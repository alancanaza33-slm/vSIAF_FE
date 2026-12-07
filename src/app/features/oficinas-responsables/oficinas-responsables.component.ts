import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { API_BASE_URL } from '@core/config/api.config';
import { OficinaService } from '@core/services/oficina.service';
import { ResponsableService } from '@core/services/responsable.service';
import { Oficina } from '@core/models/oficina.model';
import { Responsable } from '@core/models/responsable.model';

export interface UnidadItem {
  id: number;
  codigoEntidad?: string;
  nombreEntidad?: string;
  sigla?: string;
  codigo?: string;
  nombre?: string;
}

@Component({
  selector: 'app-oficinas-responsables',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './oficinas-responsables.component.html',
  styleUrl: './oficinas-responsables.component.scss',
})
export class OficinasResponsablesComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly apiBase = inject(API_BASE_URL);
  private readonly oficinaService = inject(OficinaService);
  private readonly responsableService = inject(ResponsableService);

  protected readonly cargando = signal(false);
  protected readonly cargandoResponsables = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly mensaje = signal<string | null>(null);
  protected readonly modalError = signal<string | null>(null);

  protected mostrarErrorModal(msg: string): void {
    this.error.set(msg);
    this.modalError.set(msg);
  }

  protected cerrarErrorModal(): void {
    this.modalError.set(null);
  }

  protected readonly oficinas = signal<Oficina[]>([]);
  protected readonly responsables = signal<Responsable[]>([]);
  protected readonly unidades = signal<UnidadItem[]>([]);

  // Oficina activa (Maestro)
  protected readonly oficinaSeleccionadaId = signal<number | null>(null);
  protected readonly oficinaSeleccionada = computed(() => {
    const id = this.oficinaSeleccionadaId();
    return this.oficinas().find((o) => o.id === id) ?? null;
  });

  // Modo edición/creación de Oficina
  protected modoOficina: 'VER' | 'NUEVO' | 'EDITAR' = 'VER';
  protected formOficina: Oficina = this.nuevaOficinaVacia();

  // Responsable seleccionado en la grilla (Detalle)
  protected readonly responsableSeleccionadoId = signal<number | null>(null);
  protected readonly responsableSeleccionado = computed(() => {
    const id = this.responsableSeleccionadoId();
    return this.responsables().find((r) => r.id === id) ?? null;
  });

  // Modo edición/creación de Responsable
  protected modoResponsable: 'VER' | 'NUEVO' | 'EDITAR' = 'VER';
  protected formResponsable: Responsable = this.nuevoResponsableVacio();

  protected readonly expedidos = ['LPZ', 'PTS', 'CBBA', 'SCZ', 'ORU', 'TJA', 'CHQ', 'BEN', 'PND'];

  ngOnInit(): void {
    this.cargarUnidades();
    this.cargarOficinas();
  }

  protected nuevaOficinaVacia(): Oficina {
    const unidadPorDefecto = this.unidades()[0]?.id ?? 1;
    const maxCod = this.oficinas().reduce((max, o) => {
      const n = Number(o.codigoOficina ?? o.id ?? 0);
      return Number.isFinite(n) && n > max ? n : max;
    }, 0);

    return {
      codigoOficina: String(maxCod + 1),
      nombre: '',
      observacion: '',
      estado: 'INACTIVO',
      unidadId: unidadPorDefecto,
    };
  }

  protected nuevoResponsableVacio(): Responsable {
    const oficinaId = this.oficinaSeleccionadaId() ?? undefined;
    const maxCod = this.responsables().reduce((max, r) => {
      const n = Number(r.codigoResponsable ?? r.id ?? 0);
      return Number.isFinite(n) && n > max ? n : max;
    }, 0);

    return {
      codigoResponsable: String(maxCod + 1),
      ci: '',
      expedido: 'LPZ',
      nombreCompleto: '',
      cargo: '',
      estado: 'ACTIVO',
      oficinaId,
    };
  }

  protected cargarUnidades(): void {
    this.http.get<UnidadItem[]>(`${this.apiBase}/api/organizacion/unidades`).subscribe({
      next: (data) => {
        this.unidades.set(data);
        if (data.length > 0 && this.modoOficina === 'NUEVO' && !this.formOficina.unidadId) {
          this.formOficina.unidadId = data[0].id;
        }
      },
      error: () => {
        // Si falla al listar unidades, se mantiene el valor por defecto
      },
    });
  }

  protected cargarOficinas(preferirId?: number | null): void {
    this.cargando.set(true);
    this.error.set(null);

    this.oficinaService.listar().subscribe({
      next: (data) => {
        this.oficinas.set(data);
        this.cargando.set(false);

        const objetivoId =
          preferirId ??
          this.oficinaSeleccionadaId() ??
          (data.length > 0 ? (data[0].id ?? null) : null);

        if (objetivoId && data.some((o) => o.id === objetivoId)) {
          this.seleccionarOficina(objetivoId);
        } else if (data.length > 0 && data[0].id) {
          this.seleccionarOficina(data[0].id);
        } else {
          this.oficinaSeleccionadaId.set(null);
          this.responsables.set([]);
        }
      },
      error: () => {
        this.mostrarErrorModal('No se pudieron cargar las oficinas desde la API.');
        this.cargando.set(false);
      },
    });
  }

  protected seleccionarOficina(oficinaId: number | null | undefined): void {
    this.error.set(null);
    this.mensaje.set(null);
    this.modoOficina = 'VER';
    this.cancelarResponsable(false);

    if (!oficinaId) {
      this.oficinaSeleccionadaId.set(null);
      this.responsables.set([]);
      return;
    }

    this.oficinaSeleccionadaId.set(Number(oficinaId));
    const encontrada = this.oficinas().find((o) => o.id === Number(oficinaId));
    if (encontrada) {
      this.formOficina = { ...encontrada };
    }
    this.cargarResponsablesPorOficina(Number(oficinaId));
  }

  // --- ACCIONES MAESTRO (OFICINA) ---
  protected nuevoOficina(): void {
    this.error.set(null);
    this.mensaje.set(null);
    this.modoOficina = 'NUEVO';
    this.formOficina = this.nuevaOficinaVacia();
  }

  protected modificarOficina(): void {
    const actual = this.oficinaSeleccionada();
    if (!actual?.id) return;
    this.error.set(null);
    this.mensaje.set(null);
    this.modoOficina = 'EDITAR';
    this.formOficina = { ...actual };
  }

  protected guardarOficina(): void {
    this.error.set(null);
    this.mensaje.set(null);

    const nombreLimpio = (this.formOficina.nombre ?? '').trim();
    const codigoLimpio = (this.formOficina.codigoOficina ?? '').trim();

    const nombreNormalizado = nombreLimpio.toLowerCase();
    const duplicada = this.oficinas().some((o) => {
      const mismoNombre = (o.nombre ?? '').trim().toLowerCase() === nombreNormalizado;
      if (!mismoNombre) return false;
      return esEdicion ? o.id !== this.formOficina.id : true;
    });

    if (duplicada) {
      this.mostrarErrorModal(`Ya existe una oficina registrada con el nombre "${nombreLimpio}".`);
      return;
    }
  
    if (!nombreLimpio) {
      this.mostrarErrorModal('Debe ingresar el nombre de la oficina.');
      return;
    }

    const esEdicion = this.modoOficina === 'EDITAR' && !!this.formOficina.id;
    const codigoOriginal = this.oficinaSeleccionada()?.codigoOficina ?? codigoLimpio;

    const payload: Oficina = {
      ...this.formOficina,
      codigoOficina: esEdicion ? codigoOriginal : codigoLimpio,
      nombre: nombreLimpio,
      observacion: (this.formOficina.observacion ?? '').trim(),
      estado: (this.formOficina.estado || 'INACTIVO').toUpperCase(),
      unidadId: Number(this.formOficina.unidadId ?? this.unidades()[0]?.id ?? 1),
    };

    const peticion = esEdicion
      ? this.oficinaService.actualizar(this.formOficina.id!, payload)
      : this.oficinaService.crear(payload);

    peticion.subscribe({
      next: (guardada) => {
        const oficinaFinal: Oficina = {
          ...payload,
          ...(guardada ?? {}),
          id: guardada?.id ?? this.formOficina.id,
        };

        this.oficinas.update((lista) => {
          if (!oficinaFinal.id) return [...lista, oficinaFinal];
          const existe = lista.some((o) => o.id === oficinaFinal.id);
          return existe
            ? lista.map((o) => (o.id === oficinaFinal.id ? oficinaFinal : o))
            : [...lista, oficinaFinal];
        });

        this.modoOficina = 'VER';
        this.mensaje.set('Oficina guardada correctamente.');

        if (oficinaFinal.id) {
          this.oficinaSeleccionadaId.set(oficinaFinal.id);
          this.formOficina = { ...oficinaFinal };
          this.cargarResponsablesPorOficina(oficinaFinal.id);
        }
      },
      error: (err) => {
        this.mostrarErrorModal(err?.error?.message || 'Error al guardar la oficina.');
      },
    });
  }

  protected deshacerOficina(): void {
    this.error.set(null);
    this.mensaje.set(null);
    this.modoOficina = 'VER';
    const actual = this.oficinaSeleccionada();
    this.formOficina = actual ? { ...actual } : this.nuevaOficinaVacia();
  }

  protected cambiarEstadoOficina(nuevoEstado: 'ACTIVO' | 'INACTIVO'): void {
    const actual = this.oficinaSeleccionada();
    if (!actual?.id) return;

    this.error.set(null);
    this.mensaje.set(null);

    this.http
      .patch<Oficina>(`${this.apiBase}/api/organizacion/oficinas/${actual.id}/estado`, {
        estado: nuevoEstado,
      })
      .subscribe({
        next: () => {
          this.mensaje.set(`Oficina marcada como ${nuevoEstado}.`);
          this.cargarOficinas(actual.id);
        },
        error: (err) => {
          this.mostrarErrorModal(
            err?.error?.message ||
              (nuevoEstado === 'INACTIVO'
                ? 'No se puede inactivar la oficina porque tiene responsables activos o activos fijos asociados.'
                : 'No se pudo activar la oficina.')
          );
        },
      });
  }

  // --- ACCIONES DETALLE (RESPONSABLES) ---
  protected cargarResponsablesPorOficina(oficinaId: number): void {
    this.cargandoResponsables.set(true);
    this.responsableSeleccionadoId.set(null);

    this.http
      .get<Responsable[]>(`${this.apiBase}/api/organizacion/oficinas/${oficinaId}/responsables`)
      .subscribe({
        next: (data) => {
          this.responsables.set(data);
          this.cargandoResponsables.set(false);
          if (data.length > 0 && data[0].id) {
            this.responsableSeleccionadoId.set(data[0].id);
          }
        },
        error: () => {
          // Respaldo si el endpoint específico no está disponible
          this.responsableService.listar().subscribe({
            next: (todos) => {
              const filtrados = todos.filter((r) => r.oficinaId === oficinaId);
              this.responsables.set(filtrados);
              this.cargandoResponsables.set(false);
              if (filtrados.length > 0 && filtrados[0].id) {
                this.responsableSeleccionadoId.set(filtrados[0].id);
              }
            },
            error: () => {
              this.mostrarErrorModal('No se pudieron cargar los responsables de la oficina.');
              this.cargandoResponsables.set(false);
            },
          });
        },
      });
  }

  protected seleccionarResponsable(item: Responsable): void {
    if (this.modoResponsable !== 'VER') return;
    this.error.set(null);
    this.responsableSeleccionadoId.set(item.id ?? null);
  }

  protected nuevoResponsable(): void {
    const oficinaId = this.oficinaSeleccionadaId();
    if (!oficinaId) {
      this.mostrarErrorModal('Seleccione o cree primero una oficina.');
      return;
    }
    this.error.set(null);
    this.mensaje.set(null);
    this.modoResponsable = 'NUEVO';
    this.formResponsable = {
      ...this.nuevoResponsableVacio(),
      oficinaId,
    };
  }

  protected modificarResponsable(): void {
    const actual = this.responsableSeleccionado();
    if (!actual?.id) return;
    this.error.set(null);
    this.mensaje.set(null);
    this.modoResponsable = 'EDITAR';
    this.formResponsable = { ...actual };
  }

  protected guardarResponsable(): void {
    const oficinaId = Number(this.oficinaSeleccionadaId() ?? this.formResponsable.oficinaId);
    if (!oficinaId) {
      this.mostrarErrorModal('Debe existir una oficina seleccionada para guardar el responsable.');
      return;
    }

    this.error.set(null);
    this.mensaje.set(null);

    const esEdicion = this.modoResponsable === 'EDITAR' && !!this.formResponsable.id;
    const codigoOriginalResp =
      this.responsableSeleccionado()?.codigoResponsable ?? this.formResponsable.codigoResponsable;

    const payload: Responsable = {
      ...this.formResponsable,
      codigoResponsable: esEdicion ? codigoOriginalResp : this.formResponsable.codigoResponsable,
      oficinaId,
      estado: (this.formResponsable.estado || 'ACTIVO').toUpperCase(),
    };

    const peticion = esEdicion
      ? this.responsableService.actualizar(this.formResponsable.id!, payload)
      : this.responsableService.crear(payload);

    peticion.subscribe({
      next: (guardado) => {
        const responsableFinal: Responsable = {
          ...payload,
          ...(guardado ?? {}),
          id: guardado?.id ?? this.formResponsable.id,
          oficinaId,
        };

        this.responsables.update((lista) => {
          if (!responsableFinal.id) return [...lista, responsableFinal];
          const existe = lista.some((r) => r.id === responsableFinal.id);
          return existe
            ? lista.map((r) => (r.id === responsableFinal.id ? responsableFinal : r))
            : [...lista, responsableFinal];
        });

        if (responsableFinal.id) {
          this.responsableSeleccionadoId.set(responsableFinal.id);
        }

        this.modoResponsable = 'VER';
        this.formResponsable = this.nuevoResponsableVacio();
        this.mensaje.set('Responsable guardado correctamente.');
        this.cargarResponsablesPorOficina(oficinaId);
      },
      error: (err) => {
        this.mostrarErrorModal(err?.error?.message || 'Error al guardar el responsable.');
      },
    });
  }

  protected deshacerResponsable(): void {
    this.error.set(null);
    this.mensaje.set(null);
    this.cancelarResponsable(true);
  }

  protected cancelarResponsable(limpiarError = false): void {
    if (limpiarError) {
      this.error.set(null);
    }
    this.modoResponsable = 'VER';
    this.formResponsable = this.nuevoResponsableVacio();
  }

  protected cambiarEstadoResponsable(nuevoEstado: 'ACTIVO' | 'INACTIVO'): void {
    const actual = this.responsableSeleccionado();
    const oficinaId = this.oficinaSeleccionadaId();
    if (!actual?.id || !oficinaId) return;

    this.error.set(null);
    this.mensaje.set(null);

    this.http
      .patch<Responsable>(`${this.apiBase}/api/organizacion/responsables/${actual.id}/estado`, {
        estado: nuevoEstado,
      })
      .subscribe({
        next: () => {
          this.mensaje.set(`Responsable marcado como ${nuevoEstado}.`);
          this.cargarResponsablesPorOficina(oficinaId);
        },
        error: (err) => {
          this.mostrarErrorModal(
            err?.error?.message ||
              (nuevoEstado === 'INACTIVO'
                ? 'No se puede inactivar el responsable ya que tiene activos relacionados.'
                : 'No se pudo activar el responsable.')
          );
        },
      });
  }

  protected salir(): void {
    this.router.navigate(['/']);
  }
}