import { AdminLabel, AdminText } from '@/app/admin/locale';
import { PHOTO_SHAPES, type PhotoShape } from '@/templates/street-food/sabah/section-layout';
import styles from './collection-panel.module.css';

const labels = {
  auto: 'تلقائي · Auto',
  circle: 'دائري · Circle',
  square: 'مربع · Square',
  rectangle: 'مستطيل · Wide',
  portrait: 'طولي · Tall',
};
export function PhotoShapes({
  name = 'photoShape',
  selected = 'auto',
}: {
  name?: string;
  selected?: PhotoShape;
}) {
  return (
    <fieldset className={styles.shapes}>
      <legend>
        <AdminText ar="شكل صورة الطبق" en="Dish photo shape" />
      </legend>
      <div>
        {PHOTO_SHAPES.map((shape) => (
          <label key={shape}>
            <input type="radio" name={name} value={shape} defaultChecked={shape === selected} />
            <span aria-hidden data-shape={shape} />
            <AdminLabel value={labels[shape]} />
          </label>
        ))}
      </div>
    </fieldset>
  );
}
