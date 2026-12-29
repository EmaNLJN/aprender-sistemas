fn pagina(productos: &[&str], numero: usize) -> Vec<String> {
    productos
        .iter()
        .enumerate()
        .skip((numero - 1) * 3)
        .take(3)
        .map(|(lugar, producto)| format!("{}. {producto}", lugar + 1))
        .collect()
}