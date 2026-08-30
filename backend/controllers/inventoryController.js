const supabase = require('../config/supabase');
const { success, error } = require('../utils/response');

async function createItem(req, res, next) {
  try {
    const { name, category, unit, quantity, min_threshold, notes } = req.body;

    const { data: item, error: dbError } = await supabase
      .from('inventory_items')
      .insert({
        school_id: req.user.school_id,
        name,
        category: category || null,
        unit: unit || null,
        quantity: quantity || 0,
        min_threshold: min_threshold || 0,
        notes: notes || null,
      })
      .select()
      .single();

    if (dbError) {
      if (dbError.code === '23505') {
        return error(res, { statusCode: 409, message: 'Cet article existe déjà' });
      }
      throw dbError;
    }

    return success(res, { statusCode: 201, message: 'Article ajouté', data: item });
  } catch (err) {
    next(err);
  }
}

async function listItems(req, res, next) {
  try {
    const { low_stock } = req.query;

    const { data, error: dbError } = await supabase
      .from('inventory_items')
      .select('*')
      .eq('school_id', req.user.school_id)
      .order('name');
    if (dbError) throw dbError;

    const items = low_stock === 'true' ? data.filter((i) => Number(i.quantity) <= Number(i.min_threshold)) : data;

    return success(res, { data: items });
  } catch (err) {
    next(err);
  }
}

async function updateItem(req, res, next) {
  try {
    const { name, category, unit, min_threshold, notes } = req.body;
    const updates = { updated_at: new Date().toISOString() };
    if (name !== undefined) updates.name = name;
    if (category !== undefined) updates.category = category;
    if (unit !== undefined) updates.unit = unit;
    if (min_threshold !== undefined) updates.min_threshold = min_threshold;
    if (notes !== undefined) updates.notes = notes;

    const { data: item, error: dbError } = await supabase
      .from('inventory_items')
      .update(updates)
      .eq('id', req.params.id)
      .eq('school_id', req.user.school_id)
      .select()
      .maybeSingle();

    if (dbError) {
      if (dbError.code === '23505') {
        return error(res, { statusCode: 409, message: 'Cet article existe déjà' });
      }
      throw dbError;
    }
    if (!item) return error(res, { statusCode: 404, message: 'Article non trouvé' });

    return success(res, { message: 'Article mis à jour', data: item });
  } catch (err) {
    next(err);
  }
}

async function deleteItem(req, res, next) {
  try {
    const { data: item, error: dbError } = await supabase
      .from('inventory_items')
      .delete()
      .eq('id', req.params.id)
      .eq('school_id', req.user.school_id)
      .select()
      .maybeSingle();
    if (dbError) throw dbError;
    if (!item) return error(res, { statusCode: 404, message: 'Article non trouvé' });

    return success(res, { message: 'Article supprimé' });
  } catch (err) {
    next(err);
  }
}

async function createMovement(req, res, next) {
  try {
    const { type, quantity, reason } = req.body;

    const { data: item, error: itemError } = await supabase
      .from('inventory_items')
      .select('*')
      .eq('id', req.params.id)
      .eq('school_id', req.user.school_id)
      .maybeSingle();
    if (itemError) throw itemError;
    if (!item) return error(res, { statusCode: 404, message: 'Article non trouvé' });

    const delta = type === 'in' ? Number(quantity) : -Number(quantity);
    const newQuantity = Math.round((Number(item.quantity) + delta) * 100) / 100;
    if (newQuantity < 0) {
      return error(res, { statusCode: 422, message: 'Stock insuffisant pour cette sortie' });
    }

    const { data: movement, error: movementError } = await supabase
      .from('inventory_movements')
      .insert({
        item_id: item.id,
        type,
        quantity,
        reason: reason || null,
        created_by: req.user.id,
      })
      .select('*, users(full_name)')
      .single();
    if (movementError) throw movementError;

    const { data: updatedItem, error: updateError } = await supabase
      .from('inventory_items')
      .update({ quantity: newQuantity, updated_at: new Date().toISOString() })
      .eq('id', item.id)
      .select()
      .single();
    if (updateError) throw updateError;

    return success(res, {
      statusCode: 201,
      message: type === 'in' ? 'Entrée de stock enregistrée' : 'Sortie de stock enregistrée',
      data: { item: updatedItem, movement },
    });
  } catch (err) {
    next(err);
  }
}

async function listMovements(req, res, next) {
  try {
    const { data: item } = await supabase
      .from('inventory_items')
      .select('id')
      .eq('id', req.params.id)
      .eq('school_id', req.user.school_id)
      .maybeSingle();
    if (!item) return error(res, { statusCode: 404, message: 'Article non trouvé' });

    const { data, error: dbError } = await supabase
      .from('inventory_movements')
      .select('*, users(full_name)')
      .eq('item_id', item.id)
      .order('created_at', { ascending: false });
    if (dbError) throw dbError;

    return success(res, { data });
  } catch (err) {
    next(err);
  }
}

module.exports = { createItem, listItems, updateItem, deleteItem, createMovement, listMovements };
