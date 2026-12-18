import { FeatureFlag } from 'src/config/feature-flag';
import {
  getTokenSurfaceScopes,
  isTokenSurfaceEnabled,
  SURFACE_REGISTRY,
  type TokenSurfaceId,
} from 'src/config/surface-registry';
import { SurfaceScope } from 'src/config/surface-scope';
import { ToolType } from 'src/domain/tools/domain/value-objects/tool-type.enum';
import { settableFeatureFlagStates } from 'src/iam/feature-flags/testing/feature-flags.fixtures';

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

describe('Word surface access', () => {
  const word = 'word' as TokenSurfaceId;

  function flags(wordAddinEnabled: boolean, excelAddinEnabled: boolean) {
    return {
      ...settableFeatureFlagStates(),
      [FeatureFlag.WordAddin]: wordAddinEnabled,
      [FeatureFlag.ExcelAddin]: excelAddinEnabled,
    };
  }

  it.each([false, true])(
    'allows only shared session cleanup when Word is disabled and Excel enabled is %s',
    (excelAddinEnabled) => {
      const features = flags(false, excelAddinEnabled);

      expect(isTokenSurfaceEnabled(word, features)).toBe(false);
      expect(getTokenSurfaceScopes(word, features)).toEqual([
        SurfaceScope.SESSION,
      ]);
      expect(isTokenSurfaceEnabled(excel, features)).toBe(excelAddinEnabled);
      expect(isTokenSurfaceEnabled('outlook', features)).toBe(true);
    },
  );

  it('allows only the declared Word scopes and the document read tool', () => {
    const features = flags(true, false);

    expect(getTokenSurfaceScopes(word, features)).toEqual([
      SurfaceScope.ACADEMY_READ,
      SurfaceScope.ARTIFACTS_READ,
      SurfaceScope.CHAT,
      SurfaceScope.CHAT_SETTINGS_READ,
      SurfaceScope.MODELS_READ,
      SurfaceScope.SESSION,
      SurfaceScope.UPLOADS,
      SurfaceScope.VOICE,
    ]);
    expect(SURFACE_REGISTRY.word.clientTools).toEqual(['word__read_document']);
    expect(getTokenSurfaceScopes(excel, features)).toEqual([
      SurfaceScope.SESSION,
    ]);
  });

  it('offers the Word document tool only to the Word surface', () => {
    const surfaces = Object.entries(SURFACE_REGISTRY)
      .filter(([, surface]) =>
        surface.clientTools.some(
          (tool: string) => tool === 'word__read_document',
        ),
      )
      .map(([id]) => id);
    expect(surfaces).toEqual(['word']);
  });

  it('shares Excel chat context, past chats included, but replaces the Excel capability with Word', () => {
    expect(SURFACE_REGISTRY.word.run.capabilities).toEqual(
      SURFACE_REGISTRY.excel.run.capabilities.map((capability) =>
        capability === 'excelAddIn' ? 'wordAddIn' : capability,
      ),
    );
    expect(SURFACE_REGISTRY.word.run.capabilities).toContain('chatHistory');
    expect(SURFACE_REGISTRY.word.run.capabilities).not.toContain('memory');
  });
});
