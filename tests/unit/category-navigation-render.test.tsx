import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect,it } from 'vitest';
import { CustomCategoryNavigation } from '@/templates/street-food/sabah/components/CustomCategoryNavigation';
import { readCategoryNavigation } from '@/templates/street-food/sabah/category-navigation';

it('renders every available category without an eight-category cap, with separate device styles and original images', () => {
  const categories = Array.from({length:16},(_,i)=>({id:'cat'+i,nameAr:'قسم '+i,nameEn:'Category '+i,icon:'dish',fallbackImage:'/original.webp'}));
  const html=renderToStaticMarkup(<CustomCategoryNavigation config={readCategoryNavigation({mobile:'circles',tablet:'tabs',desktop:'grid',title:true,counts:true})}
    fallbackStyle="tiles" categories={categories} selected="cat15" lang="ar" count={()=>3} onSelect={()=>{}}/>);
  expect(html).toContain('data-mobile="circles"');
  expect(html).toContain('data-desktop="grid"');
  expect(html).toContain('قسم 15');
  expect(html).toContain('aria-pressed="true"');
  expect(html).toContain('/original.webp');
  expect(html.match(/class="noriva-category-designer__item"/g)).toHaveLength(17);
});
