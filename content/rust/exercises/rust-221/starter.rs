fn rebajar(precios: &mut [i32]) {
    for i in 0..precios.len() {
        let mut precio = precios[i];
        precio = precio - 10;
    }
}