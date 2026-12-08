import { Component, EventEmitter, Input, OnInit, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  ActivoFijoDTO,
  ActivoFijoService,
  DepreciacionResponseDTO
} from '../../core/services/activo-fijo.service';

@Component({
  selector: 'app-activos-fijos',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './activos-fijos.component.html',
  styleUrls: ['./activos-fijos.component.scss']
})
export class ActivosFijosComponent implements OnInit {
  @Input() unidadId = 1;
  @Input() unidadLabel = '025 - GACETA OFICIAL DE BOLIVIA';
  @Input() usuarioActual = 'admin';
  @Input() grupos: any[] = [];
  @Input() auxiliares: any[] = [];
  @Input() oficinas: any[] = [];
  @Input() responsables: any[] = [];
  @Output() cerrar = new EventEmitter<void>();

  activos: ActivoFijoDTO[] = [];
  seleccionado: ActivoFijoDTO | null = null;
  form: ActivoFijoDTO = this.nuevoFormVacio();
  depreciacion: DepreciacionResponseDTO | null = null;
  ufvConsulta: number | null = null;

  modo: 'VER' | 'NUEVO' | 'EDITAR' = 'VER';
  modalTransferencia = false;
  modalBaja = false;

  transferForm = { oficinaId: 0, responsableId: 0, observaciones: '' };
  bajaForm = {
    fechaBaja: new Date().toISOString().substring(0, 10),
    motivoBaja: 'Disposición definitiva de bienes',
    disposicionRespaldo: ''
  };

  filtroCodigo = '';
  filtroEstadoRegistro = '';
  mensajeExito = '';
  errorModal = '';

  constructor(private activoService: ActivoFijoService) {}

  ngOnInit(): void {
    this.cargarActivos();
  }

  get auxiliaresFiltrados(): any[] {
    if (!this.form.grupoContableId) return this.auxiliares;
    return this.auxiliares.filter(
      (a) => (a.grupoContableId ?? a.grupoId ?? a.grupoContable?.id) === Number(this.form.grupoContableId)
    );
  }

  get responsablesFiltrados(): any[] {
    if (!this.form.oficinaId) return this.responsables;
    return this.responsables.filter(
      (r) => (r.oficinaId ?? r.oficina?.id) === Number(this.form.oficinaId)
    );
  }

  get cargoResponsableActual(): string {
    const resp = this.responsables.find(
      (r) => Number(r.id) === Number(this.form.responsableId)
    );
    return resp?.cargo ?? '';
  }

  get esAprobado(): boolean {
    return (this.form.estadoRegistro || '').toUpperCase() === 'APROBADO';
  }

  get esBaja(): boolean {
    return (this.form.estadoRegistro || '').toUpperCase() === 'BAJA';
  }

  get esElaborado(): boolean {
    return !this.esAprobado && !this.esBaja;
  }

  cargarActivos(): void {
    this.activoService
      .listar({ estado: this.filtroEstadoRegistro || undefined })
      .subscribe({
        next: (data) => {
          const term = this.filtroCodigo.trim().toLowerCase();
          this.activos = term
            ? data.filter(
                (a) =>
                  a.codigo.toLowerCase().includes(term) ||
                  a.descripcion.toLowerCase().includes(term)
              )
            : data;

          if (this.activos.length > 0 && !this.seleccionado) {
            this.seleccionarActivo(this.activos[0]);
          }
        },
        error: (err) => this.mostrarError(err)
      });
  }

  seleccionarActivo(activo: ActivoFijoDTO): void {
    this.modo = 'VER';
    this.seleccionado = activo;
    this.form = { ...activo };
    this.consultarDepreciacion();
  }

  iniciarNuevo(): void {
    this.limpiarMensajes();
    this.modo = 'NUEVO';
    this.depreciacion = null;
    this.form = this.nuevoFormVacio();
  }

  iniciarEditar(): void {
    if (!this.seleccionado?.id) return;
    if (this.esBaja) {
      this.errorModal = 'No se puede modificar un activo fijo dado de baja.';
      return;
    }
    this.limpiarMensajes();
    this.modo = 'EDITAR';
    this.form = { ...this.seleccionado };
  }

  cancelar(): void {
    this.limpiarMensajes();
    this.modo = 'VER';
    if (this.seleccionado) {
      this.form = { ...this.seleccionado };
    } else {
      this.form = this.nuevoFormVacio();
    }
  }

  guardar(): void {
    this.limpiarMensajes();
    this.form.usuarioMod = this.usuarioActual;

    if (this.modo === 'NUEVO') {
      this.activoService.crear(this.form).subscribe({
        next: (creado) => {
          this.mensajeExito = `Activo ${creado.codigo} registrado en estado ELABORADO.`;
          this.modo = 'VER';
          this.seleccionado = creado;
          this.form = { ...creado };
          this.cargarActivos();
          this.consultarDepreciacion();
        },
        error: (err) => this.mostrarError(err)
      });
    } else if (this.modo === 'EDITAR' && this.form.id) {
      this.activoService.modificar(this.form.id, this.form).subscribe({
        next: (actualizado) => {
          this.mensajeExito = `Activo ${actualizado.codigo} actualizado.`;
          this.modo = 'VER';
          this.seleccionado = actualizado;
          this.form = { ...actualizado };
          this.cargarActivos();
          this.consultarDepreciacion();
        },
        error: (err) => this.mostrarError(err)
      });
    }
  }

  aprobarSeleccionado(): void {
    if (!this.seleccionado?.id) return;
    this.limpiarMensajes();
    this.activoService.aprobar(this.seleccionado.id, this.usuarioActual).subscribe({
      next: (aprobado) => {
        this.mensajeExito = `Activo ${aprobado.codigo} aprobado oficialmente.`;
        this.seleccionado = aprobado;
        this.form = { ...aprobado };
        this.cargarActivos();
      },
      error: (err) => this.mostrarError(err)
    });
  }

  eliminarSeleccionado(): void {
    if (!this.seleccionado?.id) return;
    this.limpiarMensajes();
    this.activoService.eliminar(this.seleccionado.id).subscribe({
      next: () => {
        this.mensajeExito = 'Activo en estado ELABORADO eliminado.';
        this.seleccionado = null;
        this.form = this.nuevoFormVacio();
        this.depreciacion = null;
        this.cargarActivos();
      },
      error: (err) => this.mostrarError(err)
    });
  }

  abrirTransferencia(): void {
    if (!this.seleccionado?.id) return;
    this.transferForm = {
      oficinaId: this.seleccionado.oficinaId,
      responsableId: this.seleccionado.responsableId,
      observaciones: this.seleccionado.observaciones || ''
    };
    this.modalTransferencia = true;
  }

  confirmarTransferencia(): void {
    if (!this.seleccionado?.id) return;
    this.activoService.transferir(this.seleccionado.id, this.transferForm).subscribe({
      next: (actualizado) => {
        this.modalTransferencia = false;
        this.mensajeExito = `Transferencia registrada para ${actualizado.codigo}.`;
        this.seleccionado = actualizado;
        this.form = { ...actualizado };
        this.cargarActivos();
      },
      error: (err) => this.mostrarError(err)
    });
  }

  abrirBaja(): void {
    if (!this.seleccionado?.id) return;
    this.bajaForm = {
      fechaBaja: new Date().toISOString().substring(0, 10),
      motivoBaja: 'Disposición definitiva de bienes',
      disposicionRespaldo: ''
    };
    this.modalBaja = true;
  }

  confirmarBaja(): void {
    if (!this.seleccionado?.id) return;
    this.activoService.darDeBaja(this.seleccionado.id, this.bajaForm).subscribe({
      next: (dadoDeBaja) => {
        this.modalBaja = false;
        this.mensajeExito = `Activo ${dadoDeBaja.codigo} dado de baja.`;
        this.seleccionado = dadoDeBaja;
        this.form = { ...dadoDeBaja };
        this.cargarActivos();
      },
      error: (err) => this.mostrarError(err)
    });
  }

  consultarDepreciacion(): void {
    if (!this.seleccionado?.id) return;
    this.activoService
      .calcularDepreciacion(this.seleccionado.id, this.ufvConsulta ?? undefined)
      .subscribe({
        next: (res) => (this.depreciacion = res),
        error: () => (this.depreciacion = null)
      });
  }

  private nuevoFormVacio(): ActivoFijoDTO {
    return {
      codigo: '',
      codigoAdi: '',
      descripcion: '',
      fechaIncorporacion: new Date().toISOString().substring(0, 10),
      costoInicial: 0,
      depAcumuladaInicial: 0,
      ufvInicial: null,
      estado: 'BUENO',
      estadoRegistro: 'ELABORADO',
      depreciar: true,
      actualizar: true,
      organismoFinanciador: '111',
      rube: '',
      nroConvenio: '',
      observaciones: '',
      unidadId: this.unidadId,
      grupoContableId: this.grupos[0]?.id ?? 1,
      auxiliarId: this.auxiliares[0]?.id ?? 1,
      oficinaId: this.oficinas[0]?.id ?? 1,
      responsableId: this.responsables[0]?.id ?? 1
    };
  }

  private mostrarError(err: any): void {
    this.errorModal =
      err?.error?.message ||
      err?.error?.error ||
      err?.message ||
      'Ocurrió un error al procesar la operación.';
  }

  private limpiarMensajes(): void {
    this.mensajeExito = '';
    this.errorModal = '';
  }
}