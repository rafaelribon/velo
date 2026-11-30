
import { OrderDetails } from '../actions/orderLockupActions'
import { db } from './database'

import crypto from 'crypto'
import { OrderTable } from './schema';

function formatarPagamento(valor) {
  return valor
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, '')
    .toLowerCase();
}


export async function insertOrder(order: OrderDetails) {


  const data: OrderTable = {
    id: crypto.randomUUID(),
          order_number: order.number,
          color: order.color.toLowerCase().replace(' ', '-'),
          wheel_type: order.wheels.replace(' Wheels', '').toLowerCase(),
          customer_name: order.customer.name,
          customer_email: order.customer.email,
          customer_phone: order.customer.phone,
          customer_cpf: order.customer.cpf,
          payment_method: formatarPagamento(order.payment),
          total_price: order.totalPrice,
          status: order.status,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          optionals: []

  }

  await db.insertInto('orders').values(data).execute()
}

export async function deleteOrderByNumber(orderNumber: string) {
  await db.deleteFrom('orders').where('order_number', '=', orderNumber).execute()
}