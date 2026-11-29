import { Model } from '@nozbe/watermelondb';
import { date, field, readonly } from '@nozbe/watermelondb/decorators';

export default class Produto extends Model {
  static table = 'produtos';

  @field('nome') nome?: string;
  @field('titulo') titulo?: string;
  @field('preco') preco?: number;
  @field('unidade') unidade?: string;
  @field('quantidade') quantidade?: number;
  @field('localizacao') localizacao?: string;
  @field('municipio') municipio?: string;
  @field('descricao') descricao?: string;
  @readonly @date('created_at') createdAt?: Date;
  @readonly @date('updated_at') updatedAt?: Date;
}