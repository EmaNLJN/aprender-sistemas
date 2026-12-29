fn sumar_precios(precios: Vec<i32>) -> i32 {
    let mut total = 0;
    for i in 0..precios.len() {
        total = total + precios[i];
    }
    total
}

fn cuenta_del_super(precios: Vec<i32>) -> (i32, usize) {
    let total = sumar_precios(precios);
    (total, precios.len())
}