import { synchronize } from '@nozbe/watermelondb/sync';
import { database } from './index';
import { supabase } from '../services/supabase';

let sincronizando = false;

export async function sincronizarBancos() {
  // Evita erro caso a sincronização seja chamada duas vezes ao mesmo tempo
  if (sincronizando) return;
  sincronizando = true;

  try {
    await synchronize({
      database,
      pullChanges: async ({ lastPulledAt }) => {
        const { data, error } = await supabase.rpc('pull_changes', {
          last_pulled_at: lastPulledAt ? new Date(lastPulledAt).toISOString() : null,
        });

        if (error) throw new Error(error.message);

        // Garante que 'quantidade' e 'preco' venham como número puro para o WatermelonDB
        const produtosAjustados = data.changes?.produtos;
        if (produtosAjustados) {
          ['created', 'updated'].forEach((tipo) => {
            if (Array.isArray(produtosAjustados[tipo])) {
              produtosAjustados[tipo] = produtosAjustados[tipo].map((item: any) => ({
                ...item,
                preco: item.preco !== null ? Number(item.preco) : 0,
                quantidade: item.quantidade !== null ? Number(item.quantidade) : 0,
              }));
            }
          });
        }

        return {
          changes: data.changes,
          timestamp: data.timestamp,
        };
      },
      pushChanges: async ({ changes }) => {
        const { error } = await supabase.rpc('push_changes', { changes });
        if (error) throw new Error(error.message);
      },
    });
  } finally {
    sincronizando = false;
  }
}