import { Module } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AUDIT_TRAIL, CLOCK, ID_GENERATOR, UNIT_OF_WORK } from '../../shared-kernel/application/ports';
import { PrismaService } from '../../platform/persistence/prisma.service';
import { env } from '../../platform/config/env';
import { EXIGIR_MFA, GESTION_MFA, GESTION_SESION, GESTION_USUARIOS } from './application/ports/in';
import { MfaService } from './application/use-cases/mfa.service';
import { CifradoAesGcm, PrismaFactorMfaRepository, TotpRfc6238 } from './infrastructure/out/mfa-adapters';
import { MfaController } from './infrastructure/in/mfa.controller';
import { SesionService } from './application/use-cases/sesion.service';
import { UsuariosService } from './application/use-cases/usuarios.service';
import {
  Argon2Hasher,
  CryptoSecretos,
  JwtTokenEmisor,
  PrismaRolesRepository,
  PrismaUsuarioRepository,
} from './infrastructure/out/adapters';
import { AuthController } from './infrastructure/in/auth.controller';
import { UsuariosController } from './infrastructure/in/usuarios.controller';

@Module({
  controllers: [AuthController, UsuariosController, MfaController],
  providers: [
    {
      provide: GESTION_SESION,
      inject: [PrismaService, JwtService, UNIT_OF_WORK, AUDIT_TRAIL, CLOCK],
      useFactory: (prisma, jwt, uow, audit, clock) =>
        new SesionService({
          usuarios: new PrismaUsuarioRepository(prisma),
          factores: new PrismaFactorMfaRepository(prisma),
          roles: new PrismaRolesRepository(prisma),
          hasher: new Argon2Hasher(),
          tokens: new JwtTokenEmisor(jwt, env().JWT_ACCESS_TTL_SECONDS),
          secretos: new CryptoSecretos(),
          uow,
          audit,
          clock,
          politica: {
            maxIntentos: env().LOGIN_MAX_INTENTOS,
            bloqueoMinutos: env().LOGIN_BLOQUEO_MINUTOS,
            refreshDias: env().REFRESH_TOKEN_TTL_DAYS,
          },
        }),
    },
    {
      provide: GESTION_MFA,
      inject: [PrismaService, UNIT_OF_WORK, AUDIT_TRAIL, CLOCK],
      useFactory: (prisma, uow, audit, clock) => {
        const usuarios = new PrismaUsuarioRepository(prisma);
        return new MfaService({
          factores: new PrismaFactorMfaRepository(prisma),
          totp: new TotpRfc6238(),
          cifrado: new CifradoAesGcm(env().MFA_CLAVE_CIFRADO ?? env().JWT_ACCESS_SECRET),
          secretos: new CryptoSecretos(),
          uow,
          audit,
          clock,
          cuentaDe: async (actor) => (await usuarios.porId(actor.id))?.email ?? actor.nombre,
          cerrarSesionesDe: async (id) => {
            const u = await usuarios.porId(id);
            if (u) {
              u.cerrarSesion();
              await usuarios.guardar(u);
            }
          },
        });
      },
    },
    { provide: EXIGIR_MFA, useExisting: GESTION_MFA },
    {
      provide: GESTION_USUARIOS,
      inject: [PrismaService, UNIT_OF_WORK, AUDIT_TRAIL, CLOCK, ID_GENERATOR],
      useFactory: (prisma, uow, audit, clock, ids) =>
        new UsuariosService({ usuarios: new PrismaUsuarioRepository(prisma), hasher: new Argon2Hasher(), uow, audit, clock, ids }),
    },
  ],
  exports: [EXIGIR_MFA],
})
export class IdentityAccessModule {}
