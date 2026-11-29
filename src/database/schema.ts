import { appSchema, tableSchema } from '@nozbe/watermelondb';

export const mySchema = appSchema({
  version: 2,
  tables: [
    tableSchema({
      name: 'produtos',
      columns: [
        { name: 'nome', type: 'string' },
        { name: 'titulo', type: 'string', isOptional: true },
        { name: 'preco', type: 'number' },
        { name: 'unidade', type: 'string', isOptional: true },
        { name: 'quantidade', type: 'number', isOptional: true },
        { name: 'localizacao', type: 'string', isOptional: true },
        { name: 'municipio', type: 'string', isOptional: true },
        { name: 'descricao', type: 'string', isOptional: true },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
      ],
    }),
  ],
});