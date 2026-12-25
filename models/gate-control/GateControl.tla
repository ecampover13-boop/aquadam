------------------------------ MODULE GateControl ------------------------------
(***************************************************************************)
(* Modelo formal del proceso crítico de maniobra de compuertas (RF-06).    *)
(* Elemento de configuración CI-MOD-01.                                    *)
(*                                                                         *)
(* Es el modelo de docs/04-especificacion/especificacion-formal.md:       *)
(* mismos estados, mismas operaciones (OP-1 a OP-8), mismas invariantes    *)
(* (INV-01 a INV-09), restricciones (RES-01 a RES-04) y propiedades        *)
(* (P-01 a P-09). La prueba TC-1105 comprueba que los estados y las        *)
(* transiciones de este archivo son los de maniobra-estado.ts.             *)
(*                                                                         *)
(* El tiempo es discreto y acotado: la edad de la simulación y de la       *)
(* ejecución avanza con Tick y se satura en CAP, de modo que el modelo     *)
(* tiene un número finito de estados y no se queda sin tiempo.             *)
(***************************************************************************)
EXTENDS Naturals, Integers, FiniteSets

CONSTANTS
    Gates, Users, Ids, Ap,        \* compuertas, usuarios, identificadores de maniobra (1..N), aperturas posibles
    NADIE,                        \* valor «sin autorizador»
    LIM, PASO,                    \* RN-02 (40) y RN-04 (20)
    VIG, ACK, CAP,                \* RN-05 (vigencia), RN-14 (espera del ACK), saturación del tiempo
    VERIFICA_AL_EJECUTAR,         \* FALSE elimina la última verificación de RN-02 (mutante, solo para demostrar que P-01 la detecta)
    EXIGE_SEGREGACION,            \* FALSE elimina RN-06 (mutante)
    EXIGE_VIGENCIA                \* FALSE elimina RN-05 (mutante)

VARIABLES
    apertura,    \* [Gates -> Ap]            apertura física de cada compuerta
    estadoC,     \* [Gates -> estado]        OPERATIVA, EN_MANIOBRA, FUERA_SERVICIO
    evac,        \* BOOLEAN                  EVAC(embalse): evacuación confirmada aguas abajo (cambia por su cuenta)
    st,          \* [Ids -> estado]          estado de cada maniobra ("NINGUNA" = aún no existe)
    gate,        \* [Ids -> Gates]
    ant,         \* [Ids -> Ap]              apertura anterior
    obj,         \* [Ids -> Ap]              apertura objetivo
    sol,         \* [Ids -> Users]           solicitante
    aut,         \* [Ids -> Users u {NADIE}] autorizador
    sim,         \* [Ids -> -1..CAP]         edad de la simulación (-1 = sin simulación)
    ejec         \* [Ids -> -1..CAP]         edad de la ejecución (-1 = no iniciada)

vars == <<apertura, estadoC, evac, st, gate, ant, obj, sol, aut, sim, ejec>>

EstadosM == {"NINGUNA", "SOLICITADA", "SIMULADA", "AUTORIZADA", "EN_EJECUCION", "EJECUTADA",
             "REQUIERE_MANUAL", "CONFIRMADA_MANUAL", "RECHAZADA", "CANCELADA"}
Activos == {"SOLICITADA", "SIMULADA", "AUTORIZADA", "EN_EJECUCION", "REQUIERE_MANUAL"}
Terminales == {"EJECUTADA", "CONFIRMADA_MANUAL", "RECHAZADA", "CANCELADA"}

\* Tabla TRANSICIONES de maniobra-estado.ts (más la creación desde NINGUNA).
Trans == [e \in EstadosM |->
    CASE e = "NINGUNA"           -> {"SOLICITADA"}
      [] e = "SOLICITADA"        -> {"SIMULADA", "RECHAZADA", "CANCELADA"}
      [] e = "SIMULADA"          -> {"SIMULADA", "AUTORIZADA", "RECHAZADA", "CANCELADA"}
      [] e = "AUTORIZADA"        -> {"EN_EJECUCION", "CANCELADA"}
      [] e = "EN_EJECUCION"      -> {"EJECUTADA", "REQUIERE_MANUAL"}
      [] e = "REQUIERE_MANUAL"   -> {"CONFIRMADA_MANUAL"}
      [] OTHER                   -> {}]

Abs(x) == IF x >= 0 THEN x ELSE -x
Min(a, b) == IF a < b THEN a ELSE b

\* Predicados de la especificación (sección 2).
Supera(o)  == o > LIM
PasoOk(a, o) == o # a /\ Abs(o - a) =< PASO
Vigente(i) == sim[i] >= 0 /\ sim[i] < VIG
SinAck(i)  == st[i] = "EN_EJECUCION" /\ ejec[i] >= ACK
Segura(i)  == ~Supera(obj[i]) \/ evac

(***************************************************************************)
(* Estado inicial                                                          *)
(***************************************************************************)
Init ==
    /\ apertura \in [Gates -> Ap]
    /\ estadoC \in [Gates -> {"OPERATIVA", "FUERA_SERVICIO"}]
    /\ evac \in BOOLEAN
    /\ st = [i \in Ids |-> "NINGUNA"]
    /\ gate = [i \in Ids |-> CHOOSE g \in Gates : TRUE]
    /\ ant = [i \in Ids |-> CHOOSE a \in Ap : TRUE]
    /\ obj = [i \in Ids |-> CHOOSE a \in Ap : TRUE]
    /\ sol = [i \in Ids |-> CHOOSE u \in Users : TRUE]
    /\ aut = [i \in Ids |-> NADIE]
    /\ sim = [i \in Ids |-> -1]
    /\ ejec = [i \in Ids |-> -1]

(***************************************************************************)
(* Operaciones                                                             *)
(***************************************************************************)

\* El entorno: la evacuación se confirma o se revoca en cualquier momento.
CambiaEvac ==
    /\ evac' = ~evac
    /\ UNCHANGED <<apertura, estadoC, st, gate, ant, obj, sol, aut, sim, ejec>>

\* El tiempo avanza; solo envejecen las simulaciones vigentes y las ejecuciones sin ACK.
Tick ==
    /\ sim' = [i \in Ids |-> IF st[i] = "SIMULADA" THEN Min(sim[i] + 1, CAP) ELSE sim[i]]
    /\ ejec' = [i \in Ids |-> IF st[i] = "EN_EJECUCION" THEN Min(ejec[i] + 1, CAP) ELSE ejec[i]]
    /\ UNCHANGED <<apertura, estadoC, evac, st, gate, ant, obj, sol, aut>>

\* OP-1 solicitar. Las maniobras se crean en orden de identificador para no multiplicar estados simétricos.
Solicitar(i, g, o, u) ==
    /\ st[i] = "NINGUNA"
    /\ \A j \in Ids : j < i => st[j] # "NINGUNA"
    /\ estadoC[g] # "FUERA_SERVICIO"                                   \* RN-13
    /\ \A j \in Ids : ~(st[j] \in Activos /\ gate[j] = g)              \* RN-03
    /\ PasoOk(apertura[g], o)                                          \* RN-04
    /\ (~Supera(o) \/ evac)                                            \* RN-02, primera verificación
    /\ st' = [st EXCEPT ![i] = "SOLICITADA"]
    /\ gate' = [gate EXCEPT ![i] = g]
    /\ ant' = [ant EXCEPT ![i] = apertura[g]]
    /\ obj' = [obj EXCEPT ![i] = o]
    /\ sol' = [sol EXCEPT ![i] = u]
    /\ UNCHANGED <<apertura, estadoC, evac, aut, sim, ejec>>

\* OP-2 registrar la simulación (también re-simular).
Simular(i) ==
    /\ st[i] \in {"SOLICITADA", "SIMULADA"}
    /\ st' = [st EXCEPT ![i] = "SIMULADA"]
    /\ sim' = [sim EXCEPT ![i] = 0]
    /\ UNCHANGED <<apertura, estadoC, evac, gate, ant, obj, sol, aut, ejec>>

\* OP-3 autorizar.
Autorizar(i, a) ==
    /\ st[i] = "SIMULADA"
    /\ (~EXIGE_SEGREGACION \/ a # sol[i])                              \* RN-06
    /\ (~EXIGE_VIGENCIA \/ Vigente(i))                                 \* RN-05
    /\ Segura(i)                                                       \* RN-02, segunda verificación
    /\ st' = [st EXCEPT ![i] = "AUTORIZADA"]
    /\ aut' = [aut EXCEPT ![i] = a]
    /\ UNCHANGED <<apertura, estadoC, evac, gate, ant, obj, sol, sim, ejec>>

\* OP-8 rechazar (otro usuario distinto del solicitante, RN-06) y cancelar.
Rechazar(i, a) ==
    /\ st[i] \in {"SOLICITADA", "SIMULADA"}
    /\ (~EXIGE_SEGREGACION \/ a # sol[i])
    /\ st' = [st EXCEPT ![i] = "RECHAZADA"]
    /\ UNCHANGED <<apertura, estadoC, evac, gate, ant, obj, sol, aut, sim, ejec>>

Cancelar(i) ==
    /\ st[i] \in {"SOLICITADA", "SIMULADA", "AUTORIZADA"}
    /\ st' = [st EXCEPT ![i] = "CANCELADA"]
    /\ UNCHANGED <<apertura, estadoC, evac, gate, ant, obj, sol, aut, sim, ejec>>

\* OP-4 iniciar la ejecución: reserva la compuerta y envía la orden al actuador.
Iniciar(i) ==
    /\ st[i] = "AUTORIZADA"
    /\ estadoC[gate[i]] # "FUERA_SERVICIO"                             \* RN-13
    /\ (~VERIFICA_AL_EJECUTAR \/ Segura(i))                            \* RN-02, última verificación
    /\ st' = [st EXCEPT ![i] = "EN_EJECUCION"]
    /\ ejec' = [ejec EXCEPT ![i] = 0]
    /\ estadoC' = [estadoC EXCEPT ![gate[i]] = "EN_MANIOBRA"]
    /\ UNCHANGED <<apertura, evac, gate, ant, obj, sol, aut, sim>>

\* OP-5 ACK del actuador con la apertura pedida.
AckCoincide(i) ==
    /\ st[i] = "EN_EJECUCION"
    /\ st' = [st EXCEPT ![i] = "EJECUTADA"]
    /\ apertura' = [apertura EXCEPT ![gate[i]] = obj[i]]
    /\ estadoC' = [estadoC EXCEPT ![gate[i]] = "OPERATIVA"]
    /\ UNCHANGED <<evac, gate, ant, obj, sol, aut, sim, ejec>>

\* OP-5 ACK con otra apertura: no se da por bueno.
AckDiscrepa(i, r) ==
    /\ st[i] = "EN_EJECUCION"
    /\ r \in Ap /\ r # obj[i]
    /\ st' = [st EXCEPT ![i] = "REQUIERE_MANUAL"]
    /\ UNCHANGED <<apertura, estadoC, evac, gate, ant, obj, sol, aut, sim, ejec>>

\* OP-6 el vigilante pasa a manual cuando venció la espera del ACK.
Vigilante(i) ==
    /\ SinAck(i)
    /\ st' = [st EXCEPT ![i] = "REQUIERE_MANUAL"]
    /\ UNCHANGED <<apertura, estadoC, evac, gate, ant, obj, sol, aut, sim, ejec>>

\* OP-6 el actuador está caído al enviar la orden: pasa a manual de inmediato (TC-120).
FalloEnvio(i) ==
    /\ st[i] = "EN_EJECUCION"
    /\ st' = [st EXCEPT ![i] = "REQUIERE_MANUAL"]
    /\ UNCHANGED <<apertura, estadoC, evac, gate, ant, obj, sol, aut, sim, ejec>>

\* OP-7 el operador confirma la apertura física verificada v (puede diferir del objetivo).
ConfirmarManual(i, v) ==
    /\ st[i] = "REQUIERE_MANUAL"
    /\ v \in Ap
    /\ st' = [st EXCEPT ![i] = "CONFIRMADA_MANUAL"]
    /\ apertura' = [apertura EXCEPT ![gate[i]] = v]
    /\ estadoC' = [estadoC EXCEPT ![gate[i]] = "OPERATIVA"]
    /\ UNCHANGED <<evac, gate, ant, obj, sol, aut, sim, ejec>>

Next ==
    \/ CambiaEvac
    \/ Tick
    \/ \E i \in Ids, g \in Gates, o \in Ap, u \in Users : Solicitar(i, g, o, u)
    \/ \E i \in Ids : Simular(i) \/ Cancelar(i) \/ Iniciar(i) \/ AckCoincide(i) \/ Vigilante(i) \/ FalloEnvio(i)
    \/ \E i \in Ids, a \in Users : Autorizar(i, a) \/ Rechazar(i, a)
    \/ \E i \in Ids, r \in Ap : AckDiscrepa(i, r)
    \/ \E i \in Ids, v \in Ap : ConfirmarManual(i, v)

Spec == Init /\ [][Next]_vars

\* Con equidad: el tiempo avanza, el vigilante actúa y el operador de campo confirma (supuesto de P-08).
Equidad ==
    /\ WF_vars(Tick)
    /\ \A i \in Ids : WF_vars(Vigilante(i))
    /\ \A i \in Ids : WF_vars(\E v \in Ap : ConfirmarManual(i, v))
    /\ \A i \in Ids : WF_vars(AckCoincide(i) \/ (\E r \in Ap : AckDiscrepa(i, r)) \/ FalloEnvio(i))
SpecConEquidad == Spec /\ Equidad

\* La misma equidad pero SIN el vigilante: demuestra qué se pierde si RN-14 no existe.
EquidadSinVigilante ==
    /\ WF_vars(Tick)
    /\ \A i \in Ids : WF_vars(\E v \in Ap : ConfirmarManual(i, v))
SpecSinVigilante == Spec /\ EquidadSinVigilante

(***************************************************************************)
(* Invariantes de estado                                                   *)
(***************************************************************************)
TipoOk ==
    /\ apertura \in [Gates -> Ap]
    /\ estadoC \in [Gates -> {"OPERATIVA", "EN_MANIOBRA", "FUERA_SERVICIO"}]
    /\ st \in [Ids -> EstadosM]
    /\ sim \in [Ids -> -1..CAP]
    /\ ejec \in [Ids -> -1..CAP]

\* INV-01
Inv01_Rango == \A i \in Ids : st[i] # "NINGUNA" => (ant[i] \in Ap /\ obj[i] \in Ap)

\* INV-02 (P-03)
Inv02_UnaActivaPorCompuerta ==
    \A g \in Gates : Cardinality({i \in Ids : st[i] \in Activos /\ gate[i] = g}) =< 1

\* INV-04 (P-02)
Inv04_Segregacion == \A i \in Ids : aut[i] # NADIE => aut[i] # sol[i]

\* INV-05
Inv05_AutorizadaImplicaSimulada ==
    \A i \in Ids : st[i] \in {"AUTORIZADA", "EN_EJECUCION", "EJECUTADA", "REQUIERE_MANUAL", "CONFIRMADA_MANUAL"} => sim[i] >= 0

\* INV-06 (P-06)
Inv06_CompuertaEnManiobra ==
    \A g \in Gates : estadoC[g] = "EN_MANIOBRA" <=>
        (\E i \in Ids : gate[i] = g /\ st[i] \in {"EN_EJECUCION", "REQUIERE_MANUAL"})

\* INV-08 (P-07)
Inv08_PasoMaximo == \A i \in Ids : st[i] # "NINGUNA" => PasoOk(ant[i], obj[i])

(***************************************************************************)
(* Propiedades de transición (se cumplen en cada paso)                     *)
(***************************************************************************)
\* INV-03 y P-04: solo se sigue la tabla de transiciones; los terminales no tienen salida.
P04_TablaDeTransiciones ==
    [][\A i \in Ids : st'[i] # st[i] => st'[i] \in Trans[st[i]]]_vars

\* RES-01 y P-01: SOLICITADA, AUTORIZADA y EN_EJECUCION solo se alcanzan con SEGURA en ese paso.
P01_SeguraAlAvanzar ==
    [][\A i \in Ids :
        (st'[i] \in {"SOLICITADA", "AUTORIZADA", "EN_EJECUCION"} /\ st'[i] # st[i])
            => (~Supera(obj'[i]) \/ evac')]_vars

\* Solo la última verificación (antes de mover el activo físico).
P01b_SeguraAlEjecutar ==
    [][\A i \in Ids : (st'[i] = "EN_EJECUCION" /\ st[i] # "EN_EJECUCION") => (~Supera(obj[i]) \/ evac)]_vars

\* RES-02: autorizar exige simulación vigente.
Res02_Vigencia ==
    [][\A i \in Ids : (st[i] = "SIMULADA" /\ st'[i] = "AUTORIZADA") => (sim[i] >= 0 /\ sim[i] < VIG)]_vars

\* P-05 / INV-07: la apertura física solo cambia al cerrar una maniobra, y EJECUTADA deja el objetivo.
P05_AperturaSoloAlCerrar ==
    [][/\ \A g \in Gates : apertura'[g] # apertura[g] =>
            \E i \in Ids : gate[i] = g /\ st[i] \in {"EN_EJECUCION", "REQUIERE_MANUAL"}
                           /\ st'[i] \in {"EJECUTADA", "CONFIRMADA_MANUAL"}
       /\ \A i \in Ids : (st[i] # "EJECUTADA" /\ st'[i] = "EJECUTADA") => apertura'[gate[i]] = obj[i]]_vars

\* INV-09: con la compuerta fuera de servicio no se crea ni se inicia una maniobra.
Inv09_FueraDeServicio ==
    [][\A i \in Ids :
        ((st[i] = "NINGUNA" /\ st'[i] = "SOLICITADA") \/ (st[i] = "AUTORIZADA" /\ st'[i] = "EN_EJECUCION"))
            => estadoC[gate'[i]] # "FUERA_SERVICIO"]_vars

(***************************************************************************)
(* Vivacidad P-08 (con equidad del vigilante y del operador)               *)
(***************************************************************************)
P08_EjecucionTermina ==
    \A i \in Ids : (st[i] = "EN_EJECUCION") ~> (st[i] \in {"EJECUTADA", "CONFIRMADA_MANUAL"})

(***************************************************************************)
(* Propiedades que se ESPERA que fallen: documentan límites y hallazgos    *)
(***************************************************************************)
\* Límite L-1: tras la última verificación (al iniciar) la evacuación puede revocarse y la maniobra termina
\* EJECUTADA con la compuerta sobre LIM y SIN evacuación confirmada.
Ejecutada_L1 ==
    [][\A i \in Ids : (st[i] # "EJECUTADA" /\ st'[i] = "EJECUTADA") => (~Supera(obj[i]) \/ evac')]_vars

\* Hallazgo H-04: la confirmación manual registra la apertura física sin aplicar RN-04.
PasoFisico_H04 ==
    [][\A i \in Ids : (st[i] = "REQUIERE_MANUAL" /\ st'[i] = "CONFIRMADA_MANUAL") => Abs(apertura'[gate[i]] - ant[i]) =< PASO]_vars

(***************************************************************************)
(* Alcanzabilidad (P-09): cada NoAlcanza_X debe VIOLARSE, y el contraejemplo es el camino hasta X *)
(***************************************************************************)
NoAlcanza(e) == \A i \in Ids : st[i] # e
NoAlcanza_SOLICITADA == NoAlcanza("SOLICITADA")
NoAlcanza_SIMULADA == NoAlcanza("SIMULADA")
NoAlcanza_AUTORIZADA == NoAlcanza("AUTORIZADA")
NoAlcanza_EN_EJECUCION == NoAlcanza("EN_EJECUCION")
NoAlcanza_EJECUTADA == NoAlcanza("EJECUTADA")
NoAlcanza_REQUIERE_MANUAL == NoAlcanza("REQUIERE_MANUAL")
NoAlcanza_CONFIRMADA_MANUAL == NoAlcanza("CONFIRMADA_MANUAL")
NoAlcanza_RECHAZADA == NoAlcanza("RECHAZADA")
NoAlcanza_CANCELADA == NoAlcanza("CANCELADA")
================================================================================
