use std::collections::HashMap;

fn deposito(entregas: &[(&str, i32)]) -> HashMap<String, i32> {
    let mut stock = HashMap::new();
    for (producto, cantidad) in entregas {
        stock.insert(producto.to_string(), *cantidad);
    }
    stock
}