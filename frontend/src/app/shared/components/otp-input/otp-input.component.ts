import {
  Component, Input, Output, EventEmitter, ViewChildren, QueryList,
  ElementRef, OnChanges, SimpleChanges,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-otp-input',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="flex" style="gap: 8px;" [attr.autocomplete]="'one-time-code'">
      <input
        *ngFor="let d of digits; let i = index"
        #cell
        type="text"
        inputmode="numeric"
        maxlength="1"
        [value]="d"
        [attr.aria-label]="'Digit ' + (i+1) + ' of 6'"
        [style]="cellStyle(i)"
        (keydown)="onKeyDown($event, i)"
        (input)="onInput($event, i)"
        (paste)="onPaste($event)"
        (focus)="focusIdx = i"
        (blur)="focusIdx = -1"
        class="text-center focus:outline-none font-mono" />
    </div>
  `,
})
export class OtpInputComponent implements OnChanges {
  @Input() size: 'md' | 'lg' = 'md';
  @Input() error = false;
  @Input() autofocus = false;
  @Output() otpComplete = new EventEmitter<string>();
  @Output() otpChange = new EventEmitter<string>();

  @ViewChildren('cell') cells!: QueryList<ElementRef<HTMLInputElement>>;

  digits: string[] = ['', '', '', '', '', ''];
  focusIdx = -1;

  get boxSize() { return this.size === 'lg' ? 52 : 44; }
  get fontSize() { return this.size === 'lg' ? 24 : 20; }

  ngOnChanges(changes: SimpleChanges) {
    if (changes['autofocus']?.currentValue) {
      setTimeout(() => this.cells?.first?.nativeElement?.focus(), 50);
    }
  }

  cellStyle(i: number): string {
    const isFocus = i === this.focusIdx;
    const filled = !!this.digits[i];
    const borderColor = this.error
      ? '#EF4444'
      : isFocus ? '#6366F1'
      : filled  ? 'rgba(255,255,255,0.14)'
      : 'rgba(255,255,255,0.09)';
    const shadow = isFocus
      ? '0 0 0 3px rgba(99,102,241,0.18)'
      : '0 1px 0 rgba(255,255,255,0.04) inset';
    return `
      width: ${this.boxSize}px;
      height: ${this.boxSize}px;
      background: rgba(255,255,255,0.035);
      border: 1px solid ${borderColor};
      border-radius: 6px;
      box-shadow: ${shadow};
      font-size: ${this.fontSize}px;
      font-weight: 500;
      color: #F5F5F7;
      transition: all 0.15s;
      caret-color: #6366F1;
    `;
  }

  onKeyDown(e: KeyboardEvent, i: number) {
    if (e.key === 'Backspace') {
      e.preventDefault();
      if (this.digits[i]) {
        this.digits[i] = '';
        this.emit();
      } else if (i > 0) {
        this.cells.toArray()[i - 1].nativeElement.focus();
        this.digits[i - 1] = '';
        this.emit();
      }
    } else if (e.key === 'ArrowLeft' && i > 0) {
      this.cells.toArray()[i - 1].nativeElement.focus();
    } else if (e.key === 'ArrowRight' && i < 5) {
      this.cells.toArray()[i + 1].nativeElement.focus();
    }
  }

  onInput(e: Event, i: number) {
    const input = e.target as HTMLInputElement;
    const val = input.value.replace(/\D/g, '').slice(-1);
    input.value = val;
    this.digits[i] = val;

    if (val && i < 5) {
      this.cells.toArray()[i + 1].nativeElement.focus();
    }
    this.emit();
  }

  onPaste(e: ClipboardEvent) {
    e.preventDefault();
    const text = e.clipboardData?.getData('text') ?? '';
    const nums = text.replace(/\D/g, '').slice(0, 6).split('');
    nums.forEach((n, i) => { if (i < 6) this.digits[i] = n; });
    const nextIdx = Math.min(nums.length, 5);
    this.cells.toArray()[nextIdx].nativeElement.focus();
    this.emit();
  }

  reset() {
    this.digits = ['', '', '', '', '', ''];
    this.cells?.first?.nativeElement?.focus();
  }

  private emit() {
    const code = this.digits.join('');
    this.otpChange.emit(code);
    if (code.length === 6) this.otpComplete.emit(code);
  }
}
