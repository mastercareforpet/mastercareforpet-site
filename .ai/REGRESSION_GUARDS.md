# Regression Guards

Persistent product-catalog invariants. Keep guards tied to a reproducing test where possible.

## Shopee listing badge must not become product title/price
- **Symptom:** a Shopee card with a rating line such as `4` generated a product page titled `4` and price `4`.
- **Root cause:** `parse_shopee_items()` treated the first text line as the title and any digit string as price.
- **Guard:** ignore plain numeric rating/badge lines when selecting titles; parse prices only as grouped thousands (`9.000`) or 4+ digit values. `tests/test_site_integrity.py::test_shopee_product_rating_is_not_parsed_as_title_or_price` locks this behavior.
