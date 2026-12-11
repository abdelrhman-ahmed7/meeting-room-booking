import { Component, input } from '@angular/core';

@Component({
  selector: 'app-status-banner',
  template: `
    <div class="banner" [class.error]="kind() === 'error'"
      [attr.role]="kind() === 'error' ? 'alert' : 'status'">
      <span class="banner-icon" aria-hidden="true">{{ kind() === 'error' ? '!' : '✓' }}</span>
      <span>{{ message() }}</span>
    </div>
  `,
  styles: `
    .banner {
      display: flex;
      align-items: flex-start;
      gap: 0.75rem;
      padding: 0.9rem 1rem;
      border: 1px solid #a8ddca;
      border-radius: 12px;
      background: #eaf8f0;
      color: #145c40;
      font-size: 0.9rem;
      line-height: 1.45;
    }
    .banner.error { border-color: #efc4bf; background: #fff1ee; color: #9f3f37; }
    .banner-icon {
      display: grid;
      flex: 0 0 1.25rem;
      place-items: center;
      height: 1.25rem;
      border-radius: 50%;
      background: #1f8d65;
      color: #fff;
      font-size: 0.75rem;
      font-weight: 800;
    }
    .banner.error .banner-icon { background: #b65348; }
  `
})
export class StatusBannerComponent {
  readonly kind = input.required<'success' | 'error'>();
  readonly message = input.required<string>();
}
