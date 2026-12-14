import usePageTitle from '@/hooks/usePageTitle'
import * as accountantApi from '@/api/accountantApi'
import { InvoiceTable } from './AllInvoices'

const DueTodayInvoices = () => {
  usePageTitle('Due Today Invoices')
  return (
    <InvoiceTable
      title="Due Today Invoices"
      subtitle="Invoices scheduled for payment today"
      fetcher={accountantApi.getDueTodayInvoices}
    />
  )
}

export default DueTodayInvoices
