import { ComponentFixture, TestBed } from '@angular/core/testing';

import { LabelsField } from './labels-field';

describe('LabelsField', () => {
  let fixture: ComponentFixture<LabelsField>;
  let field: HTMLInputElement;

  beforeEach(async () => {
    fixture = TestBed.createComponent(LabelsField);
    fixture.componentRef.setInput('labels', ['ui']);
    await fixture.whenStable();
    field = fixture.nativeElement.querySelector('input');
  });

  const type = (text: string) => {
    field.value = text;
    field.dispatchEvent(new Event('input'));
  };

  it('adds what was typed on Enter, without sending the form', () => {
    type(' Mobile ');
    expect(fixture.componentInstance.labels()).toEqual(['ui']);
    const enter = new KeyboardEvent('keydown', { key: 'Enter', cancelable: true });
    field.dispatchEvent(enter);
    expect(fixture.componentInstance.labels()).toEqual(['ui', 'mobile']);
    expect(field.value).toBe('');
    expect(enter.defaultPrevented).toBe(true);
  });

  it('adds labels on a comma and when the form is saved, each once', () => {
    type('UI,api,');
    type('docs');
    fixture.componentInstance.commit();
    expect(fixture.componentInstance.labels()).toEqual(['ui', 'api', 'docs']);
  });

  it('removes a label', () => {
    fixture.nativeElement.querySelector('button').click();
    expect(fixture.componentInstance.labels()).toEqual([]);
  });

  it('accepts no more labels than the backend', async () => {
    type(Array.from({ length: 25 }, (_, i) => `l${i}`).join(','));
    await fixture.whenStable();
    expect(fixture.componentInstance.labels()).toHaveLength(20);
    expect(field.disabled).toBe(true);
  });
});
