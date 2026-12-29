use std::collections::HashMap;

fn precio_de(carta: &HashMap<String, i32>, plato: &str) -> i32 {
    if let Some(precio) = carta.get(plato) {
        return *precio;
    }
    -1
}

// Ya está hecha: la carta del bar. La usan las pruebas.
fn carta() -> HashMap<String, i32> {
    let mut carta = HashMap::new();
    carta.insert("café".to_string(), 1500);
    carta.insert("tostado".to_string(), 4200);
    carta.insert("agua".to_string(), 0);
    carta
}