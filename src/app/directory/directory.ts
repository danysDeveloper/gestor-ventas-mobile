import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { Pressable, ScrollView, Text, TextInput, View } from '@ng-native/components';
import { DirectoryService, type DirectoryEntry, type DirectoryKind } from '../core/directory.service.ts';
import { EmptyState } from '../ui/empty-state.ts';
import { LoadingState } from '../ui/loading-state.ts';
import { DirectoryForm } from './directory-form.ts';

/** Lista de proveedores o de canales. Solo lectura, necesita red. */
@Component({
  selector: 'app-directory',
  imports: [
    DirectoryForm,
    EmptyState,
    LoadingState,
    Pressable,
    ScrollView,
    Text,
    TextInput,
    View,
  ],
  template: `
    @if (showForm()) {
      <app-directory-form
        [kind]="kind()"
        [entry]="editing()"
        (saved)="closeForm()"
        (cancel)="closeForm()"
      />
    } @else {
    <view class="head">
      <text-input
        testID="directory-search"
        class="input"
        [accessibilityLabel]="'Buscar ' + noun()"
        [placeholder]="'Buscar ' + noun()"
        autoCapitalize="none"
        [value]="query()"
        (changeText)="query.set($event)"
      />
      <pressable
        class="add"
        accessibilityRole="button"
        testID="new-directory"
        (press)="openCreate()"
      >
        <text class="add-label">+ Nuevo</text>
      </pressable>
    </view>

    @if (loading()) {
      <app-loading-state />
    } @else if (error()) {
      <app-empty-state
        glyph="!"
        title="No se pudo cargar la lista"
        [hint]="error() ?? ''"
        actionLabel="Reintentar"
        (action)="load()"
      />
    } @else if (filtered().length === 0) {
      <app-empty-state
        glyph="◎"
        [title]="query().trim() ? 'Ningún resultado' : 'La lista está vacía'"
      />
    } @else {
      <scroll-view class="scroll">
        <view class="list">
          @for (entry of filtered(); track entry.id) {
            @if (kind() === 'suppliers') {
              <pressable
                class="row"
                accessibilityRole="button"
                [testID]="'directory-row-' + entry.id"
                (press)="openEdit(entry)"
              >
                <view class="avatar">
                  <text class="avatar-text">{{ initial(entry.name) }}</text>
                </view>
                <view class="row-text">
                  <text class="name">{{ entry.name }}</text>
                  <text class="meta">{{ detail(entry) }}</text>
                </view>
                <text class="chevron">›</text>
              </pressable>
            } @else {
              <view class="row">
                <view class="avatar">
                  <text class="avatar-text">{{ initial(entry.name) }}</text>
                </view>
                <view class="row-text">
                  <text class="name">{{ entry.name }}</text>
                  <text class="meta">{{ entry.detail ?? 'Sin detalle' }}</text>
                </view>
              </view>
            }
          }
        </view>
      </scroll-view>
    }
    }
  `,
  styles: `
    :host {
      flex: 1;
    }
    .head {
      flex-direction: row;
      align-items: center;
      gap: 8px;
      padding: 4px 16px 10px;
    }
    .add {
      padding: 11px 14px;
      border-radius: 12px;
      background-color: #9d3b2d;
    }
    .add-label {
      color: #ffffff;
      font-size: 14px;
      font-weight: 700;
    }
    .input {
      flex: 1;
      padding: 11px 14px;
      border-radius: 12px;
      border-width: 1px;
      border-color: #e7ddd4;
      background-color: #fffaf6;
      color: #26201c;
      font-size: 15px;
    }
    .scroll {
      flex: 1;
    }
    .list {
      gap: 8px;
      padding: 0 16px 24px;
    }
    .row {
      flex-direction: row;
      align-items: center;
      gap: 12px;
      padding: 12px 14px;
      border-radius: 14px;
      background-color: #fffaf6;
      border-width: 1px;
      border-color: #e7ddd4;
    }
    .avatar {
      align-items: center;
      justify-content: center;
      width: 38px;
      height: 38px;
      border-radius: 19px;
      background-color: #efe7e0;
    }
    .avatar-text {
      color: #6b615c;
      font-size: 15px;
      font-weight: 700;
    }
    .row-text {
      flex: 1;
      gap: 2px;
    }
    .name {
      color: #26201c;
      font-size: 15px;
      font-weight: 600;
    }
    .meta {
      color: #6b615c;
      font-size: 12px;
    }
    .chevron {
      color: #b7a99d;
      font-size: 18px;
    }
  `,
})
export class Directory implements OnInit {
  private readonly service = inject(DirectoryService);

  readonly kind = input.required<DirectoryKind>();

  protected readonly entries = signal<DirectoryEntry[]>([]);
  /** Proveedor en edición; null = alta o lista. */
  protected readonly editing = signal<DirectoryEntry | null>(null);
  protected readonly creating = signal(false);
  protected readonly showForm = computed(() => this.creating() || this.editing() !== null);
  protected readonly query = signal('');
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  protected readonly filtered = computed(() => {
    const text = this.query().trim().toLowerCase();
    if (!text) return this.entries();
    return this.entries().filter((entry) =>
      [entry.name, entry.detail]
        .map((value) => (value ?? '').toLowerCase())
        .some((value) => value.includes(text)),
    );
  });

  ngOnInit(): void {
    void this.load();
  }

  protected noun(): string {
    return this.kind() === 'suppliers' ? 'proveedor' : 'canal';
  }

  protected async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      this.entries.set(await this.service.list(this.kind()));
    } catch {
      this.error.set('Necesitas conexión para ver esta lista');
    } finally {
      this.loading.set(false);
    }
  }

  protected openCreate(): void {
    this.editing.set(null);
    this.creating.set(true);
  }

  protected openEdit(entry: DirectoryEntry): void {
    if (this.kind() !== 'suppliers') return;
    this.creating.set(false);
    this.editing.set(entry);
  }

  protected detail(entry: DirectoryEntry): string {
    const vales = entry.vales?.length ?? 0;
    const base = entry.detail ?? 'Sin detalle';
    if (vales === 0) return base;
    return `${base} · ${vales} ${vales === 1 ? 'vale' : 'vales'}`;
  }

  /** Cierra el formulario y recarga la lista con los cambios. */
  protected closeForm(): void {
    this.creating.set(false);
    this.editing.set(null);
    void this.load();
  }

  protected initial(name: string): string {
    return name.trim().charAt(0).toUpperCase() || '?';
  }
}
