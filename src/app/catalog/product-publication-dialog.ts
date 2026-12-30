import { Component, computed, inject, input, output, signal } from '@angular/core';
import {
  Modal,
  Pressable,
  SafeAreaProvider,
  SafeAreaView,
  ScrollView,
  Text,
  View,
} from '@ng-native/components';
import { Clipboard } from '@ng-native/expo/clipboard';
import { buildProductPublication } from '../core/product-publication.ts';
import type { Product } from '../core/models/product.model.ts';

/**
 * Diálogo «Anuncio para Revolico»: campos de solo lectura del producto y un
 * botón para copiar cada uno. La publicación sigue siendo manual.
 */
@Component({
  selector: 'app-product-publication-dialog',
  imports: [Modal, Pressable, SafeAreaProvider, SafeAreaView, ScrollView, Text, View],
  template: `
    <modal (requestClose)="closed.emit()">
      <safe-area-provider [reportInsets]="false">
        <safe-area-view class="sheet">
          <view class="head">
            <text class="title">Anuncio para Revolico</text>
            <pressable
              class="close"
              accessibilityRole="button"
              testID="publication-close"
              (press)="closed.emit()"
            >
              <text class="close-label">Cerrar</text>
            </pressable>
          </view>
          <scroll-view class="body">
            <view class="body-inner">
              <text class="intro"
                >Copia cada campo y selecciona USD en Revolico. La publicación es manual.</text
              >

              <view class="field">
                <text class="label">Título</text>
                <text class="value" testID="publication-title">{{ publication().title }}</text>
                <pressable
                  class="copy"
                  accessibilityRole="button"
                  testID="copy-title"
                  (press)="copy(publication().title, 'Título copiado')"
                >
                  <text class="copy-label">Copiar título</text>
                </pressable>
              </view>

              <view class="field">
                <text class="label">Precio (USD)</text>
                <text class="value" testID="publication-price">{{ publication().price }}</text>
                <pressable
                  class="copy"
                  accessibilityRole="button"
                  testID="copy-price"
                  (press)="copy(publication().price, 'Precio copiado')"
                >
                  <text class="copy-label">Copiar precio (usd)</text>
                </pressable>
              </view>

              <view class="field">
                <text class="label">Descripción</text>
                <text class="value" testID="publication-description">{{
                  publication().description
                }}</text>
                <pressable
                  class="copy"
                  accessibilityRole="button"
                  testID="copy-description"
                  [disabled]="!publication().description"
                  (press)="copy(publication().description, 'Descripción copiada')"
                >
                  <text class="copy-label">Copiar descripción</text>
                </pressable>
              </view>

              @if (feedback(); as message) {
                <text class="feedback" testID="publication-feedback">{{ message }}</text>
              }
            </view>
          </scroll-view>
        </safe-area-view>
      </safe-area-provider>
    </modal>
  `,
  styles: `
    .sheet {
      flex: 1;
      background-color: #f4efe9;
    }
    .head {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 14px 16px;
    }
    .title {
      color: #26201c;
      font-size: 18px;
      font-weight: 700;
    }
    .close {
      padding: 9px 12px;
      border-radius: 10px;
      background-color: #fffaf6;
      border-width: 1px;
      border-color: #e7ddd4;
    }
    .close-label {
      color: #9d3b2d;
      font-size: 14px;
      font-weight: 600;
    }
    .body {
      flex: 1;
    }
    .body-inner {
      gap: 14px;
      padding: 0 16px 24px;
    }
    .intro {
      color: #6b615c;
      font-size: 14px;
      line-height: 20px;
    }
    .field {
      gap: 6px;
      padding: 12px;
      border-radius: 12px;
      background-color: #fffaf6;
      border-width: 1px;
      border-color: #e7ddd4;
    }
    .label {
      color: #6b615c;
      font-size: 12px;
      font-weight: 600;
    }
    .value {
      color: #26201c;
      font-size: 14px;
      line-height: 20px;
    }
    .copy {
      align-items: center;
      margin-top: 4px;
      padding: 10px 12px;
      border-radius: 10px;
      background-color: #9d3b2d;
    }
    .copy:disabled {
      background-color: #d8c8bf;
    }
    .copy-label {
      color: #ffffff;
      font-size: 14px;
      font-weight: 700;
    }
    .feedback {
      color: #21763c;
      font-size: 14px;
      font-weight: 600;
    }
  `,
})
export class ProductPublicationDialog {
  private readonly clipboard = inject(Clipboard);

  readonly product = input.required<Product>();
  readonly closed = output<void>();

  protected readonly publication = computed(() => buildProductPublication(this.product()));
  protected readonly feedback = signal<string | null>(null);

  protected async copy(text: string, success: string): Promise<void> {
    try {
      await this.clipboard.write(text);
      this.feedback.set(success);
    } catch {
      this.feedback.set('No se pudo copiar al portapapeles');
    }
  }
}
