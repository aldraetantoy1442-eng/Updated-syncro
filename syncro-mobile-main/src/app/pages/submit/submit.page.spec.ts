import { ComponentFixture, TestBed } from '@angular/core/testing';
import { serializeDesiredPostAt, SubmitPage } from './submit.page';

describe('SubmitPage', () => {
  let component: SubmitPage;
  let fixture: ComponentFixture<SubmitPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(SubmitPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

});

describe('serializeDesiredPostAt', () => {
  it('serializes a desired local posting time as an ISO timestamp', () => {
    const localDateTime = '2026-12-20T14:30';

    expect(serializeDesiredPostAt(localDateTime)).toBe(new Date(localDateTime).toISOString());
  });

  it('leaves an omitted desired posting time unset', () => {
    expect(serializeDesiredPostAt('')).toBeNull();
  });

  it('rejects an invalid desired posting time', () => {
    expect(() => serializeDesiredPostAt('not-a-date')).toThrowError(RangeError);
  });
});
