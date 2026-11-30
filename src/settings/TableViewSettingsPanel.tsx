import { Switch } from "../ui/Switch";
import {
  TABLE_VIEW_APPEARANCE_SWITCHES,
  TABLE_VIEW_FEATURE_SWITCHES,
} from "../components/TableViewMenu";
import type { TableViewSettings } from "../types";

type TableViewSettingsPanelProps = {
  settings: TableViewSettings;
  onChange: (patch: Partial<TableViewSettings>) => void;
};

/**
 * Tablo Ayarlari icindeki "Gorunum" sekmesi.
 * Tablo Gorunumu menusundeki gorunum + ozellik switch'lerinin aynisi.
 */
export function TableViewSettingsPanel({ settings, onChange }: TableViewSettingsPanelProps) {
  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-5">
      <div className="mx-auto flex w-full max-w-xl flex-col gap-5">
        <section className="flex flex-col gap-3">
          <div>
            <h3 className="dark:text-dark-50 text-sm font-semibold text-gray-900">
              Tablo Görünümü
            </h3>
            <p className="dark:text-dark-300 mt-1 text-xs text-gray-500">
              Tablo düzeni ve görünüm tercihleri.
            </p>
          </div>
          <div className="dark:border-dark-500 dark:bg-dark-800/40 flex flex-col gap-2.5 rounded-lg border border-gray-200 bg-gray-50 p-3">
            {TABLE_VIEW_APPEARANCE_SWITCHES.map((item) => (
              <Switch
                key={item.key}
                label={item.label}
                checked={Boolean(settings[item.key])}
                onChange={(event) =>
                  onChange({ [item.key]: event.currentTarget.checked })
                }
              />
            ))}
          </div>
        </section>

        <section className="flex flex-col gap-3">
          <div>
            <h3 className="dark:text-dark-50 text-sm font-semibold text-gray-900">
              Özellikler
            </h3>
            <p className="dark:text-dark-300 mt-1 text-xs text-gray-500">
              Araç çubuğu ve tablo etkileşim özellikleri.
            </p>
          </div>
          <div className="dark:border-dark-500 dark:bg-dark-800/40 flex flex-col gap-2.5 rounded-lg border border-gray-200 bg-gray-50 p-3">
            {TABLE_VIEW_FEATURE_SWITCHES.map((item) => (
              <div key={item.key} className="flex flex-col gap-2.5">
                <Switch
                  label={item.label}
                  checked={Boolean(settings[item.key])}
                  onChange={(event) =>
                    onChange({ [item.key]: event.currentTarget.checked })
                  }
                />
                {item.key === "grouping" ? (
                  <Switch
                    label="Grupları Genişlet"
                    checked={settings.expandGroups}
                    disabled={!settings.grouping}
                    onChange={(event) =>
                      onChange({ expandGroups: event.currentTarget.checked })
                    }
                  />
                ) : null}
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
