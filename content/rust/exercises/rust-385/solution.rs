#[derive(PartialEq, PartialOrd)]
struct Version {
    principal: i32,
    secundario: i32,
}

fn conviene_actualizar(instalada: &Version, disponible: &Version) -> bool {
    disponible > instalada
}