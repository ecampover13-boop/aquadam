import { Component, provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { SemaforoPublicoDto } from '@aquadam/contracts';
import { MapaZonasComponent } from './mapa-zonas.component';

const presa = (id: string, lat: number, lng: number, nivel: number | null): SemaforoPublicoDto => ({
  embalseId: id, nombre: 'Presa ' + id, rio: 'Río', semaforo: 'AMARILLO', nivelActualM: nivel, porcentajeLlenado: nivel, actualizadoEn: null, mensaje: '', latitud: lat, longitud: lng,
});

@Component({
  standalone: true,
  imports: [MapaZonasComponent],
  template: `<aq-mapa-zonas [zonas]="[]" [embalses]="embalses()" [alto]="alto()" />`,
})
class AnfitrionComponent {
  readonly alto = signal(200);
  readonly embalses = signal<SemaforoPublicoDto[]>([]);
}

const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe('mapa de zonas (RF-11)', () => {
  it('[TC-1253][RF-11] si el contenedor cambia de tamaño después de crear el mapa, Leaflet recalcula su tamaño y pinta todo el recuadro', async () => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    const fx = TestBed.createComponent(AnfitrionComponent);
    document.body.appendChild(fx.nativeElement);
    fx.detectChanges();
    await esperar(50);
    const contenedor = fx.nativeElement.querySelector('.mapa') as HTMLElement;
    const mapa = (fx.debugElement.children[0].componentInstance as { mapa: { getSize(): { y: number } } }).mapa;
    expect(mapa.getSize().y).toBe(contenedor.clientHeight);

    fx.componentInstance.alto.set(380);
    fx.detectChanges();
    await esperar(150);
    expect(contenedor.clientHeight).toBeGreaterThan(300);
    expect(mapa.getSize().y).toBe(contenedor.clientHeight);
    fx.nativeElement.remove();
  });

  it('[TC-1254][RF-11] cada presa con ubicación válida se dibuja en el mapa público con su color de semáforo; una ubicación inválida no se dibuja', async () => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    const fx = TestBed.createComponent(AnfitrionComponent);
    document.body.appendChild(fx.nativeElement);
    fx.componentInstance.embalses.set([presa('A', -1.5, -79.8, 100), presa('B', -1.6, -79.7, null), presa('C', 500, 10, 90)]);
    fx.detectChanges();
    await esperar(100);
    const circulos = fx.nativeElement.querySelectorAll('path.leaflet-interactive');
    expect(circulos.length).toBe(2);
    const rellenos = Array.from(circulos).map((c) => (c as SVGElement).getAttribute('fill'));
    expect(new Set(rellenos).size).toBe(2); // con datos (amarillo) y sin datos (gris) no se confunden
    fx.nativeElement.remove();
  });
});
