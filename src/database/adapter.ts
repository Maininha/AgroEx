import LokiJSAdapter from '@nozbe/watermelondb/adapters/lokijs';
import { mySchema } from './schema';

export const adapter = new LokiJSAdapter({
  schema: mySchema,
  useWebWorker: false,
  useIncrementalIndexedDB: false,
  onSetUpError: (error) => {
    console.error('Erro ao iniciar banco local no celular:', error);
  },
});