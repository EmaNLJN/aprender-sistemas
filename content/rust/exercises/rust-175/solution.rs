fn abiertos(tabla: &[usize], clave: usize) -> i32 {
    let mut lugar = clave % tabla.len();
    let mut abiertos = 1;
    while tabla[lugar] != 0 && tabla[lugar] != clave {
        lugar = (lugar + 1) % tabla.len();
        abiertos = abiertos + 1;
    }
    abiertos
}