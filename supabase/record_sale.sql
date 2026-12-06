
create or replace function public.record_business_sale(
  p_business_id uuid,
  p_payment_method text,
  p_items jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sale_id uuid;
  v_receipt_number text;
  v_total numeric(12,2) := 0;
  v_item record;
  v_product public.products%rowtype;
  v_line_total numeric(12,2);
begin
  -- Verify business membership.
  if not public.is_business_member(p_business_id) then
    raise exception 'You do not have access to this business.';
  end if;

  -- Validate payment method.
  if p_payment_method not in ('Cash', 'M-Pesa', 'Card', 'Credit', 'Other') then
    raise exception 'Invalid payment method.';
  end if;

  -- Validate cart.
  if p_items is null
     or jsonb_typeof(p_items) <> 'array'
     or jsonb_array_length(p_items) = 0 then
    raise exception 'The sale must contain at least one item.';
  end if;

  -- Generate a unique receipt number.
  v_receipt_number :=
    'BS-' ||
    to_char(clock_timestamp(), 'YYYYMMDDHH24MISSMS') ||
    '-' ||
    upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));

  -- Create the sale record.
  insert into public.sales (
    business_id,
    receipt_number,
    payment_method,
    subtotal,
    total
  )
  values (
    p_business_id,
    v_receipt_number,
    p_payment_method,
    0,
    0
  )
  returning id into v_sale_id;

  -- Process each product, combining duplicate product IDs.
  for v_item in
    select
      product_id,
      sum(quantity) as quantity
    from jsonb_to_recordset(p_items)
      as x(product_id uuid, quantity numeric)
    group by product_id
    order by product_id
  loop
    if v_item.product_id is null
       or v_item.quantity is null
       or v_item.quantity <= 0 then
      raise exception 'Invalid product or quantity.';
    end if;

    -- Lock the product row to prevent competing sales
    -- from deducting the same stock simultaneously.
    select *
    into v_product
    from public.products
    where id = v_item.product_id
      and business_id = p_business_id
      and is_active = true
    for update;

    if not found then
      raise exception 'A product was not found in this business.';
    end if;

    if v_product.stock < v_item.quantity then
      raise exception 'Insufficient stock for product: %',
        v_product.name;
    end if;

    v_line_total := round(
      v_product.selling_price * v_item.quantity,
      2
    );

    v_total := v_total + v_line_total;

    -- Save the item sold.
    insert into public.sale_items (
      sale_id,
      product_id,
      product_name,
      unit_price,
      quantity,
      line_total
    )
    values (
      v_sale_id,
      v_product.id,
      v_product.name,
      v_product.selling_price,
      v_item.quantity,
      v_line_total
    );

    -- Deduct stock.
    update public.products
    set stock = stock - v_item.quantity,
        updated_at = now()
    where id = v_product.id;

    -- Record the stock movement.
    insert into public.stock_movements (
      business_id,
      product_id,
      movement_type,
      quantity_change,
      note
    )
    values (
      p_business_id,
      v_product.id,
      'sale',
      -v_item.quantity,
      'Sale receipt: ' || v_receipt_number
    );
  end loop;

  -- Update the final sale amount.
  update public.sales
  set subtotal = v_total,
      total = v_total
  where id = v_sale_id;

  return jsonb_build_object(
    'sale_id', v_sale_id,
    'receipt_number', v_receipt_number,
    'total', v_total
  );
end;
$$;

revoke all on function public.record_business_sale(uuid, text, jsonb)
from public;

grant execute on function public.record_business_sale(uuid, text, jsonb)
to authenticated;
