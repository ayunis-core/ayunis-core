import { FeatureFlag } from 'src/config/feature-flag';
import {
  getTokenSurfaceScopes,
  isTokenSurfaceEnabled,
  SURFACE_REGISTRY,
  type TokenSurfaceId,
} from 'src/config/surface-registry';
import { SurfaceScope } from 'src/config/surface-scope';
import { ToolType } from 'src/domain/tools/domain/value-objects/tool-type.enum';
import { settableFeatureFlagStates } from 'src/iam/feature-flags/application/testing/feature-flags.fixtures';

const excel = 'excel' as TokenSurfaceId;

function featureState(excelAddinEnabled: boolean) {
  return settableFeatureFlagStates(
    excelAddinEnabled ? [FeatureFlag.ExcelAddin] : [],
  );
}

describe('Excel surface access', () => {
  it('allows only shared session cleanup when Excel is disabled', () => {
    const features = featureState(false);

    expect(isTokenSurfaceEnabled(excel, features)).toBe(false);
    expect(getTokenSurfaceScopes(excel, features)).toEqual([
      SurfaceScope.SESSION,
    ]);
  });

  it('allows the declared Excel scopes when Excel is enabled', () => {
    const features = featureState(true);

    expect(isTokenSurfaceEnabled(excel, features)).toBe(true);
    expect(getTokenSurfaceScopes(excel, features)).toEqual([
      SurfaceScope.ACADEMY_READ,
      SurfaceScope.ARTIFACTS_READ,
      SurfaceScope.CHAT,
      SurfaceScope.CHAT_SETTINGS_READ,
      SurfaceScope.MODELS_READ,
      SurfaceScope.SESSION,
      SurfaceScope.UPLOADS,
      SurfaceScope.VOICE,
    ]);
    expect(SURFACE_REGISTRY.excel.clientTools).toEqual([
      ToolType.EXCEL_READ_RANGE,
      ToolType.EXCEL_EDIT_WORKSHEET,
      ToolType.EXCEL_DELETE_WORKSHEET,
    ]);
    expect(SURFACE_REGISTRY.excel.webShellPaths).toEqual([
      '/login',
      '/handoff',
    ]);
    expect(SURFACE_REGISTRY.excel.manifest).toEqual({
      taskPane: 'taskpane.html',
    });
  });

  it('shares Outlook chat context but replaces the Outlook capability with Excel', () => {
    expect(SURFACE_REGISTRY.excel.run.capabilities).toEqual(
      SURFACE_REGISTRY.outlook.run.capabilities.map((capability) =>
        capability === 'outlookAddIn' ? 'excelAddIn' : capability,
      ),
    );
  });

  it.each([false, true])(
    'keeps Outlook enabled when Excel enabled is %s',
    (excelAddinEnabled) => {
      const features = featureState(excelAddinEnabled);

      expect(isTokenSurfaceEnabled('outlook', features)).toBe(true);
      expect(getTokenSurfaceScopes('outlook', features)).toContain(
        SurfaceScope.CHAT,
      );
    },
  );
});
