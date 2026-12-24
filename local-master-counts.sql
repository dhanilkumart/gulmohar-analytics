SELECT 'organizations' AS table_name, COUNT(*) AS records FROM organizations
UNION ALL SELECT 'outlets', COUNT(*) FROM outlets
UNION ALL SELECT 'user_accounts', COUNT(*) FROM user_accounts
UNION ALL SELECT 'user_outlet_assignments', COUNT(*) FROM user_outlet_assignments
UNION ALL SELECT 'departments', COUNT(*) FROM departments
UNION ALL SELECT 'employees', COUNT(*) FROM employees
UNION ALL SELECT 'categories', COUNT(*) FROM categories
UNION ALL SELECT 'products', COUNT(*) FROM products
UNION ALL SELECT 'canonical_dishes', COUNT(*) FROM canonical_dishes
UNION ALL SELECT 'product_material_costs', COUNT(*) FROM product_material_costs
UNION ALL SELECT 'ingredients', COUNT(*) FROM ingredients
UNION ALL SELECT 'recipe_items', COUNT(*) FROM recipe_items
UNION ALL SELECT 'outlet_product_settings', COUNT(*) FROM outlet_product_settings
UNION ALL SELECT 'wastage_reasons', COUNT(*) FROM wastage_reasons
UNION ALL SELECT 'breakage_reasons', COUNT(*) FROM breakage_reasons
UNION ALL SELECT 'purchase_consumption_categories', COUNT(*) FROM purchase_consumption_categories
UNION ALL SELECT 'expense_categories', COUNT(*) FROM expense_categories
UNION ALL SELECT 'platform_commission_rates', COUNT(*) FROM platform_commission_rates
ORDER BY table_name;
