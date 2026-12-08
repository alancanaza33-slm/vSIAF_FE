import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface ActivoFijoDTO {
  id?: number;
  codigo: string;
  codigoAdi?: string | null;
  descripcion: string;
  fechaIncorporacion: string;
  costoInicial: number;
  depAcumuladaInicial?: number;
  ufvInicial?: number | null;
  estado: 'BUENO' | 'REGULAR' | 'MALO' | string;
  estadoRegistro?: 'ELABORADO' | 'APROBADO' | 'BAJA' | string;
  depreciar?: boolean;
  actualizar?: boolean;
  organismoFinanciador: string;
  rube?: string | null;
  nroConvenio?: string | null;
  observaciones?: string | null;
  fechaBaja?: string | null;
  disposicionRespaldo?: string | null;
  motivoBaja?: string | null;
  usuarioMod?: string | null;
  fechaUltimaMod?: string | null;
  unidadId: number;
  grupoContableId: number;
  auxiliarId: number;
  oficinaId: number;
  responsableId: number;
}

export interface AsignacionDTO {
  oficinaId: number;
  responsableId: number;
  observaciones?: string;
}

export interface BajaActivoDTO {
  fechaBaja: string;
  motivoBaja: string;
  disposicionRespaldo?: string;
}

export interface DepreciacionResponseDTO {
  activoId: number;
  codigo: string;
  descripcion: string;
  grupoContable: string;
  fechaIncorporacion: string;
  aniosTranscurridos: number;
  vidaUtilAnios: number;
  costoInicial: number;
  ufvInicial?: number | null;
  ufvActual?: number | null;
  valorActualizadoUfv: number;
  depreciacionAcumulada: number;
  valorNetoEnLibros: number;
}

@Injectable({ providedIn: 'root' })
export class ActivoFijoService {
  private readonly baseUrl = 'https://proyectvsiaf.onrender.com/api/activos';

  constructor(private http: HttpClient) {}

  listar(filtros?: {
    responsableId?: number;
    oficinaId?: number;
    grupoId?: number;
    estado?: string;
  }): Observable<ActivoFijoDTO[]> {
    let params = new HttpParams();
    if (filtros?.responsableId) params = params.set('responsableId', filtros.responsableId);
    if (filtros?.oficinaId) params = params.set('oficinaId', filtros.oficinaId);
    if (filtros?.grupoId) params = params.set('grupoId', filtros.grupoId);
    if (filtros?.estado) params = params.set('estado', filtros.estado);
    return this.http.get<ActivoFijoDTO[]>(this.baseUrl, { params });
  }

  crear(dto: ActivoFijoDTO): Observable<ActivoFijoDTO> {
    return this.http.post<ActivoFijoDTO>(this.baseUrl, dto);
  }

  modificar(id: number, dto: ActivoFijoDTO): Observable<ActivoFijoDTO> {
    return this.http.put<ActivoFijoDTO>(`${this.baseUrl}/${id}`, dto);
  }

  aprobar(id: number, usuarioMod = 'admin'): Observable<ActivoFijoDTO> {
    const params = new HttpParams().set('usuarioMod', usuarioMod);
    return this.http.patch<ActivoFijoDTO>(`${this.baseUrl}/${id}/aprobar`, {}, { params });
  }

  eliminar(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`);
  }

  transferir(id: number, dto: AsignacionDTO): Observable<ActivoFijoDTO> {
    return this.http.put<ActivoFijoDTO>(`${this.baseUrl}/${id}/asignar`, dto);
  }

  darDeBaja(id: number, dto: BajaActivoDTO): Observable<ActivoFijoDTO> {
    return this.http.patch<ActivoFijoDTO>(`${this.baseUrl}/${id}/baja`, dto);
  }

  calcularDepreciacion(id: number, ufvActual?: number): Observable<DepreciacionResponseDTO> {
    let params = new HttpParams();
    if (ufvActual != null) params = params.set('ufvActual', ufvActual);
    return this.http.get<DepreciacionResponseDTO>(`${this.baseUrl}/${id}/depreciacion`, { params });
  }
}