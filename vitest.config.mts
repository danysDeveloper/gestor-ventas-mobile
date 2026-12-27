import { ngNative } from '@ng-native/testing/vitest';
import { deviceTests } from '@ng-native/testing/device/vitest';
import { defineConfig } from 'vitest/config';

// Tres proyectos. `node` compila Angular para los tests como Metro lo hace para la app y
// los corre en Node contra una capa nativa falsa: sin emulador ni dispositivo. `ios` y
// `android` corren los archivos `*.device.ts` dentro de la app. `npm test` corre `node`.
export default defineConfig({
  test: {
    projects: [
      {
        plugins: [ngNative()],
        test: { name: 'node', setupFiles: ['./vitest.setup.ts'] },
      },
      { plugins: [deviceTests({ platform: 'ios' })] },
      { plugins: [deviceTests({ platform: 'android' })] },
    ],
  },
});
