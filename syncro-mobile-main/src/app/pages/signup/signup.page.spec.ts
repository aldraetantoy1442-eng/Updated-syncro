import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SignupPage } from './signup.page';

describe('SignupPage', () => {
  let component: SignupPage;
  let fixture: ComponentFixture<SignupPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(SignupPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('accepts an allowed proof image', () => {
    const file = new File(['proof'], 'affiliation.png', { type: 'image/png' });
    const input = { files: [file], value: 'affiliation.png' } as unknown as HTMLInputElement;

    component.selectProofFile({ target: input } as unknown as Event);

    expect(component.proofFile).toBe(file);
    expect(component.proofFileContentType).toBe('image/png');
    expect(component.proofError).toBe('');
  });

  it('rejects unsupported and oversized proof files', () => {
    const unsupportedFile = new File(['proof'], 'affiliation.txt', { type: 'text/plain' });
    const unsupportedInput = { files: [unsupportedFile], value: 'affiliation.txt' } as unknown as HTMLInputElement;

    component.selectProofFile({ target: unsupportedInput } as unknown as Event);
    expect(component.proofFile).toBeNull();
    expect(component.proofError).toContain('JPG, PNG, or WebP');

    const oversizedFile = new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'affiliation.png', { type: 'image/png' });
    const oversizedInput = { files: [oversizedFile], value: 'affiliation.png' } as unknown as HTMLInputElement;

    component.selectProofFile({ target: oversizedInput } as unknown as Event);
    expect(component.proofFile).toBeNull();
    expect(component.proofError).toContain('5 MB or smaller');
  });
});
