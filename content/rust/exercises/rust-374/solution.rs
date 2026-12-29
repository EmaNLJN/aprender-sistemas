fn con_cambio(precios: &[i32], cambio: impl Fn(i32) -> i32) -> Vec<i32> {
    let mut nuevos = vec![];
    for precio in precios {
        nuevos.push(cambio(*precio));
    }
    nuevos
}