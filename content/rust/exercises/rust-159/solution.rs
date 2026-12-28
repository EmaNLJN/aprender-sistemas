fn gasto(precios: &[i32]) -> i32 {
    let mut total = 0;
    for i in 0..precios.len() {
        total = total + precios[i];
    }
    total
}