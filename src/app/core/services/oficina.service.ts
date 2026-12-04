import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '@core/config/api.config';
import { Oficina } from '@core/models/oficina.model';

@Injectable({ providedIn: 'root' })
export class OficinaService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${inject(API_BASE_URL)}/api/organizacion/oficinas`;

  listar(): Observable<Oficina[]> {
    return this.http.get<Oficina[]>(this.baseUrl);
  }

  crear(oficina: Oficina): Observable<Oficina> {
    return this.http.post<Oficina>(this.baseUrl, oficina);
  }

  actualizar(id: number, oficina: Oficina): Observable<Oficina> {
    return this.http.put<Oficina>(`${this.baseUrl}/${id}`, oficina);
  }

  eliminar(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`);
  }
}