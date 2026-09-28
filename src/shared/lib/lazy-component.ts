import { lazy, type ComponentType } from "react";
import { recoverFromAssetLoadFailure } from "./frontend-asset-recovery";

type ExportedComponentProps<T> = T extends ComponentType<infer Props> ? Props : never;

export function lazyComponent<TModule extends Record<string, unknown>, TKey extends keyof TModule>(
  loader: () => Promise<TModule>,
  exportName: TKey,
) {
  type Props = ExportedComponentProps<TModule[TKey]>;
  return lazy(async () => {
    try {
      const component = (await loader())[exportName];
      if (!component) throw new Error(`Module is missing export ${String(exportName)}`);
      return { default: component as ComponentType<Props> };
    } catch (error) {
      if (recoverFromAssetLoadFailure(error)) {
        return await new Promise<{ default: ComponentType<Props> }>(() => undefined);
      }
      throw error;
    }
  });
}
