fn renglon(producto: &str, precio: f64) -> String {
    format!("{producto:.<10}{precio:.>8.2}")
}