import { Database } from '@nozbe/watermelondb';
import { adapter } from './adapter';
import Produto from './Produto';

export const database = new Database({
  adapter,
  modelClasses: [Produto],
});