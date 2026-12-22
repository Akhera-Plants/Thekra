import { IsObject } from 'class-validator';

/** The owner's numbers of «منهجية الزلّات»; the shape is checked by practice-core `validateMethodConfig`. */
export class UpdatePracticeMethodDto {
  @IsObject()
  config!: Record<string, unknown>;
}
