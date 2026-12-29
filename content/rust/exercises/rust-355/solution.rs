use std::collections::HashMap;

fn deposito(entregas: &[(&str, i32)]) -> HashMap<String, i32> {
    let mut stock = HashMap::new();
    for (producto, cantidad) in entregas {
        let hay = stock.entry(producto.to_string()).or_insert(0);
        *hay = *hay + *cantidad;
    }
    stock
}