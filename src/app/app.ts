import { Component, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterOutlet } from '@angular/router';
import { CLIENT_BRANDING } from './core/config/client-branding';

@Component({
  imports: [RouterOutlet],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
  protected readonly branding = inject(CLIENT_BRANDING);

  constructor() {
    inject(Title).setTitle(this.branding.displayName);
  }
}
