import { ApiExtension } from '@nestjs/swagger';
import { applyDecorators, SetMetadata } from '@nestjs/common';
import type { SurfaceScope } from 'src/config/surface-scope';

export const SURFACE_SCOPE_KEY = 'surfaceScope';

export const RequireSurfaceScope = (scope: SurfaceScope) =>
  applyDecorators(
    SetMetadata(SURFACE_SCOPE_KEY, scope),
    ApiExtension('x-surface-scope', scope),
  );
