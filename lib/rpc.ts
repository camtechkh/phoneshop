import { core } from './svc/core';
import { stock } from './svc/stock';
import { invoices } from './svc/invoices';
import { credit } from './svc/credit';
import { finance, reports } from './svc/reports';
import { data } from './svc/data';
import { usersSvc } from './svc/users';
import { images } from './svc/images';
import { backup } from './svc/backup';

export const REGISTRY: Record<string, (a: any, u?: any) => Promise<any>> = {
  ...core, ...stock, ...invoices, ...credit, ...finance, ...reports, ...data, ...usersSvc, ...images, ...backup,
};
