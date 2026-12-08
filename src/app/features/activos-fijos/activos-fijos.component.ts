import { Component, EventEmitter, Input, OnChanges, OnInit, Output, SimpleChanges } from '@angular/core';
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
export class ActivosFijosComponent implements OnInit, OnChanges {
  @Input() unidadId = 1;
  @Input() unidadLabel = 'UNIDAD: 12   UATF';
  @Input() usuarioActual = 'admin';
  @Input() grupos: any[] = [];
  @Input() auxiliares: any[] = [];
  @Input() oficinas: any[] = [];
  @Input() responsables: any[] = [];
  @Output() cerrar = new EventEmitter<void>();

  activos: ActivoFijoDTO[] = [];
  seleccionado: ActivoFijoDTO | null = null;
  form: ActivoFijoDTO & {
    idBien?: string;
    factorActual?: number;
  } = this.nuevoFormVacio();
  depreciacion: DepreciacionResponseDTO | null = null;
  ufvConsulta: number | null = null;

  // Incorporación dividida en DD / MM / AAAA como en el vSIAF
  incorpDia = '';
  incorpMes = '';
  incorpAnio = '';

  // Bloque inferior "CALCULADOS A:"
  calcDia = '';
  calcMes = '';
  calcAnio = '';
  calcUfv: number | null = null;

  modo: 'VER' | 'NUEVO' | 'EDITAR' = 'VER';
  modalTransferencia = false;
  modalBaja = false;

  transferForm: {
    oficinaId: number;
    responsableId: number;
    auxiliarId?: number;
    observaciones: string;
  } = {
    oficinaId: 0,
    responsableId: 0,
    auxiliarId: 0,
    observaciones: ''
  };

  bajaForm = {
    fechaBaja: new Date().toISOString().substring(0, 10),
    motivoBaja: 'Disposición definitiva de bienes',
    disposicionRespaldo: ''
  };

  filtroCodigo = '';
  filtroEstadoRegistro = '';
  mensajeExito = '';
  errorModal = '';

  private static readonly MESES = [
    'ENERO', 'FEBRERO', 'MARZO', 'ABRIL', 'MAYO', 'JUNIO',
    'JULIO', 'AGOSTO', 'SEPTIEMBRE', 'OCTUBRE', 'NOVIEMBRE', 'DICIEMBRE'
  ];

  constructor(private activoService: ActivoFijoService) {}

  ngOnInit(): void {
    this.setCalculadosHoy();
    this.cargarActivos();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (
      changes['grupos'] ||
      changes['auxiliares'] ||
      changes['oficinas'] ||
      changes['responsables'] ||
      changes['unidadId']
    ) {
      if (this.modo === 'NUEVO' && !this.seleccionado) {
        this.form = this.nuevoFormVacio();
        this.sincronizarPartesFecha(this.form.fechaIncorporacion);
      }
    }
  }

  get auxiliaresFiltrados(): any[] {
    const grupoId = Number(this.form.grupoContableId);
    if (!grupoId) return this.auxiliares;
    return this.auxiliares.filter(
      (a) => Number(a.grupoContableId ?? a.grupoId ?? a.grupoContable?.id) === grupoId
    );
  }

  get responsablesFiltrados(): any[] {
    const oficinaId = Number(this.form.oficinaId);
    if (!oficinaId) return this.responsables;
    const filtrados = this.responsables.filter(
      (r) => Number(r.oficinaId ?? r.oficina?.id) === oficinaId
    );
    return filtrados.length > 0 ? filtrados : this.responsables;
  }

  get cargoResponsableActual(): string {
    const resp = this.responsables.find(
      (r) => Number(r.id) === Number(this.form.responsableId)
    );
    return resp?.cargo ?? '';
  }

  get oficinaActualNombre(): string {
    const id = this.seleccionado?.oficinaId;
    const found = this.oficinas.find((o) => Number(o.id) === Number(id));
    return found?.nombre ?? String(id ?? '');
  }

  get responsableActualNombre(): string {
    const id = this.seleccionado?.responsableId;
    const found = this.responsables.find((r) => Number(r.id) === Number(id));
    return found?.nombreCompleto ?? String(id ?? '');
  }

  get nombreMesCalculado(): string {
    const idx = Number(this.calcMes) - 1;
    return idx >= 0 && idx < 12 ? ActivosFijosComponent.MESES[idx] : '';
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

  setCalculadosHoy(): void {
    const hoy = new Date();
    this.calcDia = String(hoy.getDate()).padStart(2, '0');
    this.calcMes = String(hoy.getMonth() + 1).padStart(2, '0');
    this.calcAnio = String(hoy.getFullYear());
    if (this.calcUfv == null && this.ufvConsulta != null) {
      this.calcUfv = this.ufvConsulta;
    }
  }

  onGrupoChange(): void {
    this.form.grupoContableId = Number(this.form.grupoContableId) || (undefined as any);
    const disponibles = this.auxiliaresFiltrados;
    this.form.auxiliarId = disponibles.length > 0 ? Number(disponibles[0].id) : (undefined as any);
  }

  onOficinaChange(): void {
    this.form.oficinaId = Number(this.form.oficinaId) || (undefined as any);
    const disponibles = this.responsablesFiltrados;
    if (disponibles.length > 0) {
      const actualValido = disponibles.some((r) => Number(r.id) === Number(this.form.responsableId));
      if (!actualValido) {
        this.form.responsableId = Number(disponibles[0].id);
      }
    }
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
    this.form = { ...activo, factorActual: (activo as any).factorActual ?? 1 };
    this.sincronizarPartesFecha(this.form.fechaIncorporacion);
    this.consultarDepreciacion();
  }

  iniciarNuevo(): void {
    this.limpiarMensajes();
    this.modo = 'NUEVO';
    this.depreciacion = null;
    this.form = this.nuevoFormVacio();
    this.sincronizarPartesFecha(this.form.fechaIncorporacion);
  }

  iniciarEditar(): void {
    if (!this.seleccionado?.id) return;
    if (this.esBaja) {
      this.errorModal = 'No se puede modificar un activo fijo dado de baja.';
      return;
    }
    this.limpiarMensajes();
    this.modo = 'EDITAR';
    this.form = { ...this.seleccionado, factorActual: (this.seleccionado as any).factorActual ?? 1 };
    this.sincronizarPartesFecha(this.form.fechaIncorporacion);
  }

  cancelar(): void {
    this.limpiarMensajes();
    this.modo = 'VER';
    if (this.seleccionado) {
      this.form = { ...this.seleccionado, factorActual: (this.seleccionado as any).factorActual ?? 1 };
      this.sincronizarPartesFecha(this.form.fechaIncorporacion);
    } else {
      this.form = this.nuevoFormVacio();
      this.sincronizarPartesFecha(this.form.fechaIncorporacion);
    }
  }

  guardar(): void {
    this.limpiarMensajes();
    const fechaArmada = this.construirFechaIso();
    if (!fechaArmada) {
      this.errorModal = 'Ingrese una fecha de incorporación válida (Día, Mes y Año).';
      return;
    }

    this.form.fechaIncorporacion = fechaArmada;
    this.form.usuarioMod = this.usuarioActual;
    this.form.unidadId = Number(this.form.unidadId || this.unidadId || 1);
    this.form.grupoContableId = Number(this.form.grupoContableId);
    this.form.auxiliarId = Number(this.form.auxiliarId);
    this.form.oficinaId = Number(this.form.oficinaId);
    this.form.responsableId = Number(this.form.responsableId);

    if (this.modo === 'NUEVO') {
      this.activoService.crear(this.form).subscribe({
        next: (creado) => {
          this.mensajeExito = `Activo ${creado.codigo} registrado en estado ELABORADO.`;
          this.modo = 'VER';
          this.seleccionado = creado;
          this.form = { ...creado, factorActual: (creado as any).factorActual ?? 1 };
          this.sincronizarPartesFecha(this.form.fechaIncorporacion);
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
          this.form = { ...actualizado, factorActual: (actualizado as any).factorActual ?? 1 };
          this.sincronizarPartesFecha(this.form.fechaIncorporacion);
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
        this.form = { ...aprobado, factorActual: (aprobado as any).factorActual ?? 1 };
        this.sincronizarPartesFecha(this.form.fechaIncorporacion);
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
        this.sincronizarPartesFecha(this.form.fechaIncorporacion);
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
      auxiliarId: this.seleccionado.auxiliarId,
      observaciones: this.seleccionado.observaciones || ''
    };
    this.modalTransferencia = true;
  }

  confirmarTransferencia(): void {
    if (!this.seleccionado?.id) return;
    const payload: any = {
      oficinaId: Number(this.transferForm.oficinaId),
      responsableId: Number(this.transferForm.responsableId),
      auxiliarId: Number(this.transferForm.auxiliarId),
      observaciones: this.transferForm.observaciones
    };
    this.activoService.transferir(this.seleccionado.id, payload).subscribe({
      next: (actualizado) => {
        this.modalTransferencia = false;
        this.mensajeExito = `Transferencia registrada para ${actualizado.codigo}.`;
        this.seleccionado = actualizado;
        this.form = { ...actualizado, factorActual: (actualizado as any).factorActual ?? 1 };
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
        this.form = { ...dadoDeBaja, factorActual: (dadoDeBaja as any).factorActual ?? 1 };
        this.cargarActivos();
      },
      error: (err) => this.mostrarError(err)
    });
  }

  consultarDepreciacion(): void {
    if (!this.seleccionado?.id) return;
    const ufv = this.calcUfv ?? this.ufvConsulta ?? undefined;
    this.activoService
      .calcularDepreciacion(this.seleccionado.id, ufv)
      .subscribe({
        next: (res) => (this.depreciacion = res),
        error: () => (this.depreciacion = null)
      });
  }

  private sincronizarPartesFecha(fechaIso?: string): void {
    if (!fechaIso) {
      this.incorpDia = '';
      this.incorpMes = '';
      this.incorpAnio = '';
      return;
    }
    const [anio, mes, dia] = fechaIso.substring(0, 10).split('-');
    this.incorpDia = dia || '';
    this.incorpMes = mes || '';
    this.incorpAnio = anio || '';
  }

  private construirFechaIso(): string | null {
    const diaNum = Number(this.incorpDia);
    const mesNum = Number(this.incorpMes);
    const anioNum = Number(this.incorpAnio);

    if (
      !Number.isInteger(diaNum) || diaNum < 1 || diaNum > 31 ||
      !Number.isInteger(mesNum) || mesNum < 1 || mesNum > 12 ||
      !Number.isInteger(anioNum) || anioNum < 1900 || anioNum > 2100
    ) {
      return null;
    }

    const dd = String(diaNum).padStart(2, '0');
    const mm = String(mesNum).padStart(2, '0');
    const aaaa = String(anioNum).padStart(4, '0');
    return `${aaaa}-${mm}-${dd}`;
  }

  private nuevoFormVacio(): ActivoFijoDTO & { idBien?: string; factorActual?: number } {
    const grupoInicial = this.grupos[0]?.id ? Number(this.grupos[0].id) : (undefined as any);
    const auxDeGrupo = grupoInicial
      ? this.auxiliares.find(
          (a) => Number(a.grupoContableId ?? a.grupoId ?? a.grupoContable?.id) === grupoInicial
        )
      : this.auxiliares[0];
    const auxiliarInicial = auxDeGrupo?.id ? Number(auxDeGrupo.id) : (undefined as any);
    const oficinaInicial = this.oficinas[0]?.id ? Number(this.oficinas[0].id) : (undefined as any);
    const responsableInicial = this.responsables[0]?.id
      ? Number(this.responsables[0].id)
      : (undefined as any);

    return {
      codigo: '',
      codigoAdi: '',
      idBien: '',
      descripcion: '',
      fechaIncorporacion: new Date().toISOString().substring(0, 10),
      costoInicial: 0,
      depAcumuladaInicial: 0,
      factorActual: 1,
      ufvInicial: null,
      estado: 'BUENO',
      estadoRegistro: 'ELABORADO',
      depreciar: true,
      actualizar: true,
      organismoFinanciador: '111',
      rube: '',
      nroConvenio: '',
      observaciones: '',
      unidadId: Number(this.unidadId || 1),
      grupoContableId: grupoInicial,
      auxiliarId: auxiliarInicial,
      oficinaId: oficinaInicial,
      responsableId: responsableInicial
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