import type {ThemeSettings} from './personalization-types';
export type PortalTheme='light'|'dark';
export function resolvePortalTheme(settings:Pick<ThemeSettings,'allowSwitch'|'defaultMode'>,saved:unknown,system:PortalTheme):PortalTheme {
 if(settings.allowSwitch&&(saved==='light'||saved==='dark'))return saved;
 return settings.defaultMode==='system'?system:settings.defaultMode;
}
