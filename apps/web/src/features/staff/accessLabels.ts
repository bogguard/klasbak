import { MODULES, type Access } from '@klasbak/shared';
import { useTranslation } from 'react-i18next';

/** "Beheerder", or per module what someone may do: "Bibliotheek: beheren". */
export function useAccessLabels() {
  const { t } = useTranslation();
  return (access: Access): string[] =>
    access.admin
      ? [t('access.admin')]
      : MODULES.flatMap((module) => {
          const level = access.modules[module];
          return level
            ? [`${t(`manageNav.sections.${module}`)}: ${t(`access.levels.${level}`).toLowerCase()}`]
            : [];
        });
}
