import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '@core/config/api.config';
import { Responsable } from '@core/models/responsable.model';

@Injectable({ providedIn: 'root' })
export class ResponsableService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${inject(API_BASE_URL)}/api/organizacion/responsables`;

  listar(): Observable<Responsable[]> {
    return this.http.get<Responsable[]>(this.baseUrl);
  }

  crear(responsable: Responsable): Observable<Responsable> {
    return this.http.post<Responsable>(this.baseUrl, responsable);
  }

  actualizar(id: number, responsable: Responsable): Observable<Responsable> {
    return this.http.put<Responsable>(`${this.baseUrl}/${id}`, responsable);
  }

  eliminar(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`);
  }
}