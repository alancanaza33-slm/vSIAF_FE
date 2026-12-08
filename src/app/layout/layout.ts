import { HttpClient } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { Router, RouterOutlet } from '@angular/router';
import { catchError, of } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import { ActivosFijosComponent } from '../features/activos-fijos/activos-fijos.component';
import { AboutDialog } from './about-dialog/about-dialog';

interface MenuItem {
  label: string;
  /** Índice de la letra subrayada (atajo). */
  mnemonic: number;
  route?: string;
  action?: 'logout' | 'activos-fijos';
}

@Component({
  selector: 'app-layout',
  imports: [RouterOutlet, AboutDialog, ActivosFijosComponent],
  templateUrl: './layout.html',
  styleUrl: './layout.scss',
})
export class Layout {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly http = inject(HttpClient);

  private readonly apiUrl = 'https://proyectvsiaf.onrender.com/api';

  protected readonly session = this.auth.session;
  protected readonly sidebarOpen = signal(false);
  protected readonly aboutOpen = signal(false);
  protected readonly activosFijosOpen = signal(false);
  protected readonly active = signal<string | null>(null);

  protected readonly grupos = signal<any[]>([]);
  protected readonly auxiliares = signal<any[]>([]);
  protected readonly oficinas = signal<any[]>([]);
  protected readonly responsables = signal<any[]>([]);

  private static readonly THEMES = [
    '1.PNG',
    '2.PNG',
    '3.PNG',
    '4.PNG',
    '5.PNG',
    '6.png',
    '7.PNG',
    '8.PNG',
    '9.PNG',
  ];

  protected readonly headerBackground = `url('assets/images/barravsiaf.jpg')`;

  protected readonly background = `url('assets/images/themes/${
    Layout.THEMES[Math.floor(Math.random() * Layout.THEMES.length)]
  }')`;

  protected readonly menu: MenuItem[] = [
    { label: 'Activos Fijos', mnemonic: 0, action: 'activos-fijos' },
    { label: 'Grupos y Auxiliares', mnemonic: 0 },
    { label: 'Oficinas y Responsables', mnemonic: 0, route: '/oficinas-responsables' },
    { label: 'Generar Reportes', mnemonic: 8 },
    { label: 'Administradores', mnemonic: 1 },
    { label: 'Iniciar sesión', mnemonic: 0, action: 'logout' },
    { label: 'Respaldos BD', mnemonic: 10 },
    { label: 'Administrar Unidad', mnemonic: 1 },
    { label: 'Localizacion BD', mnemonic: 0 },
  ];

  protected toggleSidebar(): void {
    this.sidebarOpen.update((open) => !open);
  }

  protected select(item: MenuItem): void {
    if (item.action === 'logout') {
      this.logout();
      return;
    }
    if (item.action === 'activos-fijos') {
      this.active.set(item.label);
      this.sidebarOpen.set(false);
      this.activosFijosOpen.set(true);
      this.cargarCatalogos();
      return;
    }
    this.active.set(item.label);
    this.sidebarOpen.set(false);
    if (item.route) {
      this.router.navigateByUrl(item.route);
    }
  }

  protected logout(): void {
    this.auth.logout();
    this.router.navigateByUrl('/login');
  }

  private cargarCatalogos(): void {
    // Ajusta estas rutas si en tu backend se llaman distinto (por ejemplo /grupos-contables o /auxiliares)
    this.http
      .get<any[]>(`${this.apiUrl}/grupos-contables`)
      .pipe(catchError(() => of([])))
      .subscribe((data) => this.grupos.set(Array.isArray(data) ? data : []));

    this.http
      .get<any[]>(`${this.apiUrl}/auxiliares`)
      .pipe(catchError(() => of([])))
      .subscribe((data) => this.auxiliares.set(Array.isArray(data) ? data : []));

    this.http
      .get<any[]>(`${this.apiUrl}/oficinas`)
      .pipe(catchError(() => of([])))
      .subscribe((data) => this.oficinas.set(Array.isArray(data) ? data : []));

    this.http
      .get<any[]>(`${this.apiUrl}/responsables`)
      .pipe(catchError(() => of([])))
      .subscribe((data) => this.responsables.set(Array.isArray(data) ? data : []));
  }
}