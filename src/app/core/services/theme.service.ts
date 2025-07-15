import { Injectable, signal, effect, Inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

@Injectable({
  providedIn: 'root'
})
export class ThemeService {
  // Signal for theme state
  isDarkTheme = signal(false);

  constructor(@Inject(PLATFORM_ID) private platformId: Object) {
    // Only access browser APIs when running in browser
    if (isPlatformBrowser(this.platformId)) {
      // Check for saved theme preference or default to system preference
      const savedTheme = localStorage.getItem('n8n-theme');
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      
      const isDark = savedTheme === 'dark' || (!savedTheme && prefersDark);
      this.isDarkTheme.set(isDark);
      
      // Apply theme on initialization
      this.applyTheme(isDark);
    }
    
    // Effect to watch theme changes and apply them
    effect(() => {
      if (isPlatformBrowser(this.platformId)) {
        this.applyTheme(this.isDarkTheme());
      }
    }, { allowSignalWrites: true });
  }

  toggleTheme(): void {
    const newTheme = !this.isDarkTheme();
    this.isDarkTheme.set(newTheme);
    
    if (isPlatformBrowser(this.platformId)) {
      localStorage.setItem('n8n-theme', newTheme ? 'dark' : 'light');
    }
  }

  setTheme(isDark: boolean): void {
    this.isDarkTheme.set(isDark);
    
    if (isPlatformBrowser(this.platformId)) {
      localStorage.setItem('n8n-theme', isDark ? 'dark' : 'light');
    }
  }

  private applyTheme(isDark: boolean): void {
    if (isPlatformBrowser(this.platformId)) {
      const html = document.documentElement;
      if (isDark) {
        html.setAttribute('data-theme', 'dark');
        html.classList.add('dark-theme');
      } else {
        html.setAttribute('data-theme', 'light');
        html.classList.remove('dark-theme');
      }
    }
  }
}
