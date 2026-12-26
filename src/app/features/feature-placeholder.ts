import { Component, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';

@Component({
  template: '<h1>{{ heading }}</h1>',
})
export class FeaturePlaceholder {
  private readonly label: unknown = inject(ActivatedRoute).snapshot.data['label'];
  protected readonly heading = typeof this.label === 'string' ? this.label : '';
}
