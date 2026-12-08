import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivosFijosComponent } from '../../../activos-fijos/activos-fijos.component';

@Component({
  selector: 'app-home-page',
  standalone: true,
  imports: [
    CommonModule,
    ActivosFijosComponent
  ],
  templateUrl: './home-page.html',
  styleUrl: './home-page.scss'
})
export class HomePage {
  mostrarActivosFijos = false;

  unidadIdSeleccionada = 1;
  unidadLabelSeleccionada = '025 - GACETA OFICIAL DE BOLIVIA';
  usuarioActual = 'admin';

  grupos: any[] = [];
  auxiliares: any[] = [];
  oficinas: any[] = [];
  responsables: any[] = [];

  abrirActivosFijos(): void {
    this.mostrarActivosFijos = true;
  }
}