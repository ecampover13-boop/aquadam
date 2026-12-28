import { Component, provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MapaZonasComponent } from './mapa-zonas.component';

@Component({
  standalone: true,
  imports: [MapaZonasComponent],
  template: `<aq-mapa-zonas [zonas]="[]" [alto]="alto()" />`,
})
class AnfitrionComponent {
  readonly alto = signal(200);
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
});
