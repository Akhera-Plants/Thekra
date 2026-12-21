import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';

/**
 * `Quote.searchKey` is the database's own search column (generated from textAr, read only by raw SQL in
 * src/modules/search). Omitted from every model read so quote queries do not carry a second copy of each text.
 * Applied at run time only: typing the client with it would make PrismaService unassignable to PrismaClient, which
 * the import scripts and the tests pass it as. Nothing reads `searchKey` through the client.
 */
const OMIT_GENERATED: Prisma.PrismaClientOptions['omit'] = { quote: { searchKey: true } };

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  constructor() {
    super({ omit: OMIT_GENERATED });
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
